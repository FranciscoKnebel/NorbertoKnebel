import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const host = readFileSync(new URL('../public/CNAME', import.meta.url), 'utf8').trim();
const site = new URL('https://' + host);
const manifest = JSON.parse(
  readFileSync(new URL('../infra/cloudflare/headers.json', import.meta.url), 'utf8'),
);
const expectedHeaders = manifest.action_parameters.headers;

function parseCsp(value) {
  const directives = new Map();
  for (const part of value.split(';')) {
    const tokens = part.trim().split(/\s+/).filter(Boolean);
    if (!tokens.length) continue;
    const name = tokens[0].toLowerCase();
    if (directives.has(name))
      throw new Error(`Content-Security-Policy com diretiva repetida ${name}`);
    directives.set(name, new Set(tokens.slice(1)));
  }
  return directives;
}

function parsePermissionsPolicy(value) {
  const directives = new Map();
  for (const part of value.split(',')) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    directives.set(trimmed.slice(0, eq).trim().toLowerCase(), trimmed.slice(eq + 1).trim());
  }
  return directives;
}

const requiredCsp = parseCsp(expectedHeaders['Content-Security-Policy'].value);
const requiredPermissions = parsePermissionsPolicy(expectedHeaders['Permissions-Policy'].value);

export async function checkHeaders({ request = fetch } = {}) {
  const errors = [];
  let checked = 0;
  let assetPath;

  async function inspect(path, verify) {
    const url = new URL(path, site).href;
    checked++;
    try {
      const response = await request(url, {
        redirect: 'manual',
        signal: AbortSignal.timeout(10_000),
      });
      if (response.status !== 200) {
        await response.body?.cancel();
        throw new Error(`HTTP ${response.status}, esperado 200`);
      }
      await verify(response);
    } catch (error) {
      errors.push(`${url} - ${error.message}`);
    }
  }

  for (const path of ['/', '/en/']) {
    await inspect(path, async (response) => {
      const h = (name) => response.headers.get(name)?.trim() ?? '';
      const hsts = h('strict-transport-security').match(/max-age=(\d+)/i);
      if (!hsts || Number(hsts[1]) < 31536000) {
        throw new Error('Strict-Transport-Security ausente ou menor que 1 ano');
      }
      if (h('x-content-type-options').toLowerCase() !== 'nosniff') {
        throw new Error('X-Content-Type-Options diferente de nosniff');
      }
      if (h('referrer-policy').toLowerCase() !== 'strict-origin-when-cross-origin') {
        throw new Error('Referrer-Policy diferente de strict-origin-when-cross-origin');
      }

      const permissionsRaw = h('permissions-policy');
      if (!permissionsRaw) {
        throw new Error('Permissions-Policy ausente');
      }
      const actualPermissions = parsePermissionsPolicy(permissionsRaw);
      for (const [feature, expectedVal] of requiredPermissions.entries()) {
        if (actualPermissions.get(feature) !== expectedVal) {
          throw new Error(
            `Permissions-Policy divergente para ${feature} (esperado ${feature}=${expectedVal})`,
          );
        }
      }

      if (h('x-frame-options').toUpperCase() !== 'DENY') {
        throw new Error('X-Frame-Options diferente de DENY');
      }

      const cspRaw = h('content-security-policy');
      if (!cspRaw) {
        throw new Error('Content-Security-Policy ausente');
      }
      const actualCsp = parseCsp(cspRaw);
      for (const [directive, requiredTokens] of requiredCsp.entries()) {
        const actualTokens = actualCsp.get(directive);
        if (!actualTokens) {
          throw new Error(`Content-Security-Policy sem diretiva obrigatoria ${directive}`);
        }
        for (const token of requiredTokens) {
          if (!actualTokens.has(token)) {
            throw new Error(
              `Content-Security-Policy sem valor obrigatorio ${token} em ${directive}`,
            );
          }
        }
        if (actualTokens.size !== requiredTokens.size) {
          throw new Error(`Content-Security-Policy com valor extra em ${directive}`);
        }
      }
      for (const directive of actualCsp.keys()) {
        if (!requiredCsp.has(directive)) {
          throw new Error(`Content-Security-Policy com diretiva extra ${directive}`);
        }
      }

      const html = await response.text();
      if (!assetPath) {
        const match = html.match(/href="(\/_astro\/[^"]+\.(?:css|woff2))"/);
        if (match) assetPath = match[1];
      }
      if (/cloudflareinsights\.com/i.test(html)) {
        throw new Error(
          'Cloudflare Web Analytics injetado no HTML fora da politica de privacidade',
        );
      }
      if (/__cf_email__|email-decode\.min\.js/i.test(html)) {
        throw new Error(
          'Cloudflare Email Address Obfuscation ativo no HTML (desative em Scrape Shield para norberto.knebel.inf.br)',
        );
      }
    });
  }

  if (!assetPath) {
    errors.push(
      `${new URL('/', site).href} - nenhum arquivo /_astro/ encontrado no HTML para conferir cache`,
    );
  } else {
    await inspect(assetPath, async (response) => {
      await response.body?.cancel();
      const cache = response.headers.get('cache-control') ?? '';
      const age = cache.match(/(?:^|,)\s*max-age=(\d+)\s*(?:,|$)/i);
      if (!age || Number(age[1]) < 31536000) {
        throw new Error(`Cache-Control curto para arquivo com hash (${cache || 'ausente'})`);
      }
      const directives = cache
        .toLowerCase()
        .split(',')
        .map((value) => value.trim());
      if (
        !directives.includes('immutable') ||
        directives.some((value) => /^(no-store|no-cache)\b/.test(value))
      ) {
        throw new Error(`Cache-Control divergente para arquivo imutavel (${cache})`);
      }
    });
  }

  return { checked, errors };
}

if (fileURLToPath(import.meta.url) === process.argv[1]) {
  const { checked, errors } = await checkHeaders();
  console.log(`${checked} verificacoes de cabecalhos e cache, ${errors.length} divergencias.`);
  for (const message of errors) console.error(message);
  if (errors.length) process.exitCode = 1;
}
