import { existsSync, globSync, readFileSync } from 'node:fs';
import { sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const host = readFileSync(new URL('../public/CNAME', import.meta.url), 'utf8').trim();
const defaultOrigin = 'https://' + host;

function extractMeta(html) {
  const title = html.match(/<title>([^<]+)<\/title>/i)?.[1] ?? '';
  const canonical = html.match(/<link[^>]+rel="canonical"[^>]+href="([^"]+)"/i)?.[1] ?? '';
  const ogImage = html.match(/<meta[^>]+property="og:image"[^>]+content="([^"]+)"/i)?.[1] ?? '';
  const twitterImage =
    html.match(/<meta[^>]+name="twitter:image"[^>]+content="([^"]+)"/i)?.[1] ?? '';
  const hasManifest = /<link[^>]+rel="manifest"[^>]+href="\/site\.webmanifest"/i.test(html);
  const alternates = Array.from(
    html.matchAll(/<link[^>]+rel="alternate"[^>]+hreflang="([^"]+)"[^>]+href="([^"]+)"/gi),
    ([, lang, href]) => [lang, href],
  ).sort(([a], [b]) => a.localeCompare(b));

  const jsonLdPayloads = Array.from(
    html.matchAll(/<script[^>]+type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi),
    ([, raw]) => {
      try {
        return JSON.parse(raw);
      } catch {
        return null;
      }
    },
  );

  const scriptTags = Array.from(
    html.matchAll(/<script(?![^>]+type="application\/ld\+json")([^>]*)>([\s\S]*?)<\/script>/gi),
    ([, attrs, body]) => {
      const src = attrs.match(/\bsrc="([^"]+)"/i)?.[1];
      return src ? `src:${src}` : `inline:${body.trim()}`;
    },
  );

  const analyticsMatch = html.match(/data-analytics="([^"]*)"/i);
  const analyticsId = analyticsMatch ? analyticsMatch[1] : '';
  const hasAnalyticsAttr = Boolean(analyticsMatch);
  const astroAssets = Array.from(
    new Set(html.match(/\/_astro\/[^"'\s)]+\.(?:css|woff2|js|webp)/g) ?? []),
  ).sort();

  return {
    title,
    canonical,
    ogImage,
    twitterImage,
    hasManifest,
    alternates,
    jsonLdPayloads,
    scriptTags,
    analyticsId,
    hasAnalyticsAttr,
    astroAssets,
  };
}

export async function checkPublication({
  base = process.env.PUBLIC_SITE_URL || defaultOrigin,
  distDir = 'dist',
  expectedGaId = process.env.PUBLIC_GA_MEASUREMENT_ID?.trim() ?? '',
  request = fetch,
} = {}) {
  const errors = [];
  let checked = 0;

  if (!existsSync(distDir)) {
    throw new Error(`Diretorio ${distDir} nao encontrado. Rode npm run build antes de verificar.`);
  }

  async function fetchPath(path, expectedStatus = 200) {
    const url = new URL(path, base);
    checked++;
    const response = await request(url, {
      redirect: 'manual',
      cache: 'no-store',
      signal: AbortSignal.timeout(12_000),
    });
    if (response.status !== expectedStatus) {
      await response.body?.cancel();
      throw new Error(`HTTP ${response.status}, esperado ${expectedStatus}`);
    }
    return response;
  }

  const files = (pattern) =>
    globSync(pattern, { cwd: distDir }).map((file) => '/' + file.split(sep).join('/'));
  const searchPages = ['/busca/', '/en/search/'];
  const pages = files('**/index.html')
    .map((file) => file.replace(/index\.html$/, ''))
    .filter((path) => !searchPages.includes(path));
  if (!pages.includes('/') || !pages.includes('/en/')) throw new Error('Build local incompleto');
  for (const path of pages) {
    try {
      const localFile = distDir + (path === '/' ? '/index.html' : path + 'index.html');
      const local = extractMeta(readFileSync(localFile, 'utf8'));
      const liveHtml = await (await fetchPath(path, 200)).text();
      const live = extractMeta(liveHtml);

      if (live.title !== local.title) errors.push(`${path} - <title> diverge do build local`);
      if (live.canonical !== local.canonical) {
        errors.push(`${path} - canonical diverge (${live.canonical} != ${local.canonical})`);
      }
      if (JSON.stringify(live.alternates) !== JSON.stringify(local.alternates)) {
        errors.push(`${path} - hreflang diverge do build local`);
      }
      if (live.ogImage !== local.ogImage || live.twitterImage !== local.twitterImage) {
        errors.push(`${path} - OG/Twitter image diverge do build local`);
      }
      if (!live.hasManifest) errors.push(`${path} - <link rel="manifest"> ausente`);

      const validGraph =
        live.jsonLdPayloads.length > 0 &&
        live.jsonLdPayloads.every(
          (payload) => payload && Array.isArray(payload['@graph']) && payload['@graph'].length > 0,
        );
      if (!validGraph) {
        errors.push(`${path} - JSON-LD ausente ou @graph vazio`);
      } else if (JSON.stringify(live.jsonLdPayloads) !== JSON.stringify(local.jsonLdPayloads)) {
        errors.push(`${path} - JSON-LD diverge do build local`);
      }

      for (const expectedScript of local.scriptTags) {
        if (!live.scriptTags.includes(expectedScript)) {
          errors.push(`${path} - script esperado ausente no HTML publicado`);
          break;
        }
      }

      if (expectedGaId) {
        if (live.analyticsId !== expectedGaId) {
          errors.push(
            `${path} - GA4 diverge (publicado="${live.analyticsId}", esperado="${expectedGaId}")`,
          );
        }
      } else if (live.hasAnalyticsAttr) {
        errors.push(`${path} - atributo data-analytics inesperado quando GA4 esta desligado`);
      }
      if (JSON.stringify(live.astroAssets) !== JSON.stringify(local.astroAssets)) {
        errors.push(`${path} - referencias a /_astro/ divergem do build local`);
      }
    } catch (error) {
      errors.push(`${path} - ${error.message}`);
    }
  }

  // Verify noindex search pages never include GA4 consent markup.
  for (const searchPath of searchPages) {
    try {
      const searchHtml = await (await fetchPath(searchPath, 200)).text();
      if (/data-analytics=/i.test(searchHtml)) {
        errors.push(`${searchPath} - pagina noindex nao deve conter data-analytics`);
      }
    } catch (error) {
      errors.push(`${searchPath} - ${error.message}`);
    }
  }

  // Verify real HTTP 404 status.
  try {
    const notFound = await fetchPath('/pagina-inexistente-verificacao-publicacao', 404);
    const html404 = await notFound.text();
    if (/data-analytics=/i.test(html404)) {
      errors.push('/404.html - pagina noindex nao deve conter data-analytics');
    }
    if (!html404.includes('name="robots" content="noindex"')) {
      errors.push('/pagina-inexistente-verificacao-publicacao - 404 sem noindex');
    }
  } catch (error) {
    errors.push(`/pagina-inexistente-verificacao-publicacao - ${error.message}`);
  }

  // Verify sitemaps (including index and referenced sitemap-0.xml), llms.txt and webmanifest against dist/.
  for (const textFile of [
    '/sitemap.xml',
    '/sitemap-index.xml',
    '/sitemap-0.xml',
    '/llms.txt',
    '/site.webmanifest',
  ]) {
    try {
      const localText = readFileSync(distDir + textFile, 'utf8').trim();
      const liveText = (await (await fetchPath(textFile, 200)).text()).trim();
      if (liveText !== localText) {
        errors.push(`${textFile} - conteudo publicado diverge do build local`);
      }
    } catch (error) {
      errors.push(`${textFile} - ${error.message}`);
    }
  }

  const binaryFiles = [
    '/favicon.ico',
    '/favicon-32.png',
    '/favicon-96.png',
    '/apple-touch-icon.png',
    '/icon-192.png',
    '/icon-512.png',
    '/og-image.pt.png',
    '/og-image.en.png',
    ...files('og/*/*.png'),
    // Include chunks imported by other modules, even when they have no script tag of their own.
    ...files('_astro/**/*.*'),
  ];

  for (const file of binaryFiles) {
    try {
      const localBuf = readFileSync(distDir + file);
      const response = await fetchPath(file, 200);
      const buf = Buffer.from(await response.arrayBuffer());
      if (file.endsWith('.png')) {
        if (buf.length < 24 || buf.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') {
          errors.push(`${file} - cabecalho PNG invalido`);
        } else {
          const expectedW = localBuf.readUInt32BE(16);
          const expectedH = localBuf.readUInt32BE(20);
          const actualW = buf.readUInt32BE(16);
          const actualH = buf.readUInt32BE(20);
          if (actualW !== expectedW || actualH !== expectedH) {
            errors.push(
              `${file} - dimensoes PNG divergem (${actualW}x${actualH} != ${expectedW}x${expectedH})`,
            );
          }
        }
      } else if (file.endsWith('.ico')) {
        if (buf.length < 6 || buf.readUInt16LE(0) !== 0 || buf.readUInt16LE(2) !== 1) {
          errors.push(`${file} - cabecalho ICO invalido`);
        }
      }
      if (!buf.equals(localBuf)) {
        errors.push(`${file} - conteudo publicado diverge do build local`);
      }
    } catch (error) {
      errors.push(`${file} - ${error.message}`);
    }
  }

  return { checked, errors };
}

if (fileURLToPath(import.meta.url) === process.argv[1]) {
  const { checked, errors } = await checkPublication();
  console.log(`${checked} verificacoes de publicacao, ${errors.length} divergencias.`);
  for (const message of errors) console.error(message);
  if (errors.length) process.exitCode = 1;
}
