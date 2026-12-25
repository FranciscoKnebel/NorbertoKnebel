import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { checkHeaders } from '../scripts/verificar-cabecalhos.mjs';
import { checkHttps } from '../scripts/verificar-https.mjs';
import { checkPublication } from '../scripts/verificar-publicacao.mjs';

test('Cloudflare edge rule manifests are valid JSON scoped strictly to norberto.knebel.inf.br', () => {
  const headers = JSON.parse(readFileSync('infra/cloudflare/headers.json', 'utf8'));
  const cache = JSON.parse(readFileSync('infra/cloudflare/cache.json', 'utf8'));
  const assets = JSON.parse(readFileSync('infra/cloudflare/asset-headers.json', 'utf8'));
  const redirects = JSON.parse(readFileSync('infra/cloudflare/redirects.json', 'utf8'));

  expect(headers.expression).toBe('(http.host eq "norberto.knebel.inf.br")');
  expect(headers.action_parameters.headers['Strict-Transport-Security'].value).toContain(
    'max-age=31536000',
  );
  const csp = headers.action_parameters.headers['Content-Security-Policy'].value as string;
  expect(csp).toContain("default-src 'self'");
  expect(csp).toContain("object-src 'none'");
  expect(csp).toContain("'wasm-unsafe-eval'");
  expect(csp).toContain('https://virtual.unijui.edu.br');
  expect(csp).toContain("frame-ancestors 'none'");

  expect(cache.expression).toBe(
    '(http.host eq "norberto.knebel.inf.br" and starts_with(http.request.uri.path, "/_astro/"))',
  );
  expect(cache.action_parameters.edge_ttl.default).toBe(31536000);
  expect(cache.action_parameters.browser_ttl.default).toBe(31536000);
  expect(assets.expression).toBe(
    cache.expression.slice(0, -1) + ' and http.response.code in {200 206 304})',
  );
  expect(assets.action_parameters.headers['Cache-Control'].value).toBe(
    'public, max-age=31536000, immutable',
  );

  expect(redirects.expression).toContain('norberto.knebel.inf.br');
  expect(redirects.action_parameters.from_value.preserve_query_string).toBe(true);
});

test('checkHttps accepts 301/308 redirects preserving path and UTM parameters and rejects dropped queries', async () => {
  const okRequest: typeof fetch = async (input) => {
    const url = new URL(String(input));
    if (url.protocol === 'https:') return new Response('ok', { status: 200 });
    return new Response(null, {
      status: 301,
      headers: { location: 'https://' + url.host + url.pathname + url.search },
    });
  };
  const pass = await checkHttps({ request: okRequest });
  expect(pass.errors).toEqual([]);
  expect(pass.checked).toBe(6);

  const badRequest: typeof fetch = async (input) => {
    const url = new URL(String(input));
    if (url.protocol === 'https:') return new Response('ok', { status: 200 });
    return new Response(null, { status: 301, headers: { location: 'https://' + url.host + '/' } });
  };
  const fail = await checkHttps({ request: badRequest });
  expect(fail.errors.length).toBeGreaterThanOrEqual(2);
});

test('checkHeaders verifies all 6 security headers, hashed asset TTL, and rejects injected beacons or cf email obfuscation', async () => {
  const headersCfg = JSON.parse(readFileSync('infra/cloudflare/headers.json', 'utf8'));
  const secHeaders = Object.fromEntries(
    Object.entries(headersCfg.action_parameters.headers).map(([key, def]) => [
      key,
      (def as { value: string }).value,
    ]),
  );

  const goodRequest: typeof fetch = async (input) => {
    const url = new URL(String(input));
    if (url.pathname.startsWith('/_astro/')) {
      return new Response('body{}', {
        status: 200,
        headers: { 'cache-control': 'public, max-age=31536000, immutable' },
      });
    }
    return new Response('<!doctype html><link rel="stylesheet" href="/_astro/Layout.abc123.css">', {
      status: 200,
      headers: secHeaders,
    });
  };
  const pass = await checkHeaders({ request: goodRequest });
  expect(pass.errors).toEqual([]);
  expect(pass.checked).toBe(3);

  const obfuscatedRequest: typeof fetch = async (input) => {
    const url = new URL(String(input));
    if (url.pathname.startsWith('/_astro/')) {
      return new Response('body{}', {
        status: 200,
        headers: { 'cache-control': 'max-age=14400' },
      });
    }
    return new Response(
      '<link rel="stylesheet" href="/_astro/Layout.abc123.css"><span class="__cf_email__">[email]</span>',
      { status: 200, headers: secHeaders },
    );
  };
  const fail = await checkHeaders({ request: obfuscatedRequest });
  expect(fail.errors.some((e) => e.includes('Email Address Obfuscation'))).toBe(true);
  expect(fail.errors.some((e) => e.includes('Cache-Control curto'))).toBe(true);

  // Stripping inline/Google CSP tokens or relaxing Permissions-Policy must be rejected.
  const brokenPolicyRequest: typeof fetch = async (input) => {
    const url = new URL(String(input));
    if (url.pathname.startsWith('/_astro/')) {
      return new Response('body{}', {
        status: 200,
        headers: { 'cache-control': 'public, max-age=31536000, immutable' },
      });
    }
    return new Response('<!doctype html><link rel="stylesheet" href="/_astro/Layout.abc123.css">', {
      status: 200,
      headers: {
        ...secHeaders,
        'Permissions-Policy': 'camera=*, geolocation=(), microphone=()',
        'Content-Security-Policy':
          "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; object-src 'none'; frame-ancestors 'none'; form-action 'self' https://virtual.unijui.edu.br",
      },
    });
  };
  const brokenPolicy = await checkHeaders({ request: brokenPolicyRequest });
  expect(brokenPolicy.errors.some((e) => e.includes('Permissions-Policy divergente'))).toBe(true);

  const strippedCspRequest: typeof fetch = async (input) => {
    const url = new URL(String(input));
    if (url.pathname.startsWith('/_astro/')) {
      return new Response('body{}', {
        status: 200,
        headers: { 'cache-control': 'public, max-age=31536000, immutable' },
      });
    }
    return new Response('<!doctype html><link rel="stylesheet" href="/_astro/Layout.abc123.css">', {
      status: 200,
      headers: {
        ...secHeaders,
        'Content-Security-Policy':
          "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; object-src 'none'; frame-ancestors 'none'; form-action 'self' https://virtual.unijui.edu.br",
      },
    });
  };
  const strippedCsp = await checkHeaders({ request: strippedCspRequest });
  expect(strippedCsp.errors.some((e) => e.includes('Content-Security-Policy sem'))).toBe(true);

  const csp = secHeaders['Content-Security-Policy'];
  for (const policy of [
    csp.replace('script-src ', 'script-src * '),
    csp.replace('script-src ', 'script-src https: '),
    'script-src *; ' + csp,
    csp + '; script-src-elem *',
  ]) {
    const result = await checkHeaders({
      request: async (input) => {
        const response = await goodRequest(input);
        response.headers.set('Content-Security-Policy', policy);
        return response;
      },
    });
    expect(
      result.errors.some((e) => e.includes('Content-Security-Policy')),
      policy,
    ).toBe(true);
  }
  for (const cache of [
    'public, max-age=31536000',
    's-max-age=31536000, immutable',
    'no-store, max-age=31536000, immutable',
  ]) {
    const result = await checkHeaders({
      request: async (input) => {
        const response = await goodRequest(input);
        response.headers.set('Cache-Control', cache);
        return response;
      },
    });
    expect(
      result.errors.some((e) => e.includes('Cache-Control')),
      cache,
    ).toBe(true);
  }
});

test('checkPublication validates live output against local dist including real 404 status', async ({
  baseURL,
}) => {
  const result = await checkPublication({ base: baseURL!, distDir: 'dist', expectedGaId: '' });
  expect(result.errors).toEqual([]);
  expect(result.checked).toBeGreaterThan(140);
});

test('checkPublication rejects incomplete pages, swapped or truncated assets and missing imports', async ({
  baseURL,
}) => {
  const degradedRequest: typeof fetch = async (input) => {
    const url = new URL(String(input));
    if (url.pathname === '/favicon-96.png') return new Response('<html>not a png</html>');
    if (url.pathname === '/sitemap-0.xml') return new Response('not found', { status: 404 });
    if (url.pathname.startsWith('/_astro/copy.')) return new Response('not found', { status: 404 });
    if (url.pathname === '/og/pt/city.png')
      return new Response(readFileSync('dist/og/en/city.png'));
    if (url.pathname === '/og/en/cv.png')
      return new Response(readFileSync('dist/og/en/cv.png').subarray(0, 24));
    if (url.pathname === '/og-image.pt.png') {
      return new Response(readFileSync('dist/favicon-32.png'), {
        status: 200,
        headers: { 'content-type': 'image/png' },
      });
    }
    if (url.pathname === '/') {
      const response = await fetch(input);
      const html = (await response.text())
        .replace(
          /<script type="application\/ld\+json">[\s\S]*?<\/script>/,
          '<script type="application/ld+json">{"@context":"https://schema.org","@graph":[]}</script>',
        )
        .replace(/<script type="module"[\s\S]*?<\/script>/g, '');
      return new Response(html, { status: 200, headers: { 'content-type': 'text/html' } });
    }
    return fetch(input);
  };
  const degraded = await checkPublication({
    base: baseURL!,
    distDir: 'dist',
    expectedGaId: '',
    request: degradedRequest,
  });
  expect(degraded.errors.some((e) => e.includes('cabecalho PNG invalido'))).toBe(true);
  expect(degraded.errors.some((e) => e.includes('/sitemap-0.xml - HTTP 404'))).toBe(true);
  expect(degraded.errors.some((e) => e.includes('dimensoes PNG divergem'))).toBe(true);
  expect(degraded.errors.some((e) => e.includes('/_astro/copy.') && e.includes('HTTP 404'))).toBe(
    true,
  );
  expect(degraded.errors).toContain('/og/pt/city.png - conteudo publicado diverge do build local');
  expect(degraded.errors).toContain('/og/en/cv.png - conteudo publicado diverge do build local');
  expect(degraded.errors.some((e) => e.includes('JSON-LD ausente ou @graph vazio'))).toBe(true);
  expect(degraded.errors.some((e) => e.includes('script esperado ausente'))).toBe(true);
});
