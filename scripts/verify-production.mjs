import { readFileSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';

const origin =
  'https://' + readFileSync(new URL('../public/CNAME', import.meta.url), 'utf8').trim();
const language = (path) => (path.startsWith('/en/') ? 'en' : 'pt');
const searches = ['/busca/', '/en/search/'];

/**
 * @param {string} base
 * @param {string | undefined} revision Optional for an untagged local build.
 * @param {(url: URL, options: RequestInit) => Promise<Response>} [request]
 */
export async function verifySite(base, revision, request = fetch) {
  async function get(path) {
    const url = new URL(path, base);
    if (url.origin !== new URL(base).origin) throw new Error('Unexpected origin for ' + path);
    if (revision) url.searchParams.set('revision', revision);
    const response = await request(url, {
      signal: AbortSignal.timeout(12_000),
      redirect: 'error',
      cache: 'no-store',
    });
    if (!response.ok) throw new Error(path + ' returned HTTP ' + response.status);
    return response;
  }

  async function checkPage(path) {
    const html = await (await get(path)).text();
    if (
      !html.includes('<html lang="' + language(path) + '"') ||
      !html.includes('<main id="main"')
    ) {
      throw new Error('Unexpected content or language on ' + path);
    }
    if (revision && !html.includes('name="build-revision" content="' + revision + '"')) {
      throw new Error('Expected revision ' + revision + ' on ' + path);
    }
    const marker = searches.includes(path)
      ? 'name="robots" content="noindex"'
      : 'rel="canonical" href="' + origin + path + '"';
    if (!html.includes(marker)) throw new Error('Incorrect page metadata on ' + path);
  }

  // Reject an old release before downloading the rest of the site.
  await checkPage('/');
  const sitemap = await (await get('/sitemap.xml')).text();
  function sitemapPaths(xml) {
    return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, href]) => {
      const url = new URL(href);
      if (
        href !== origin + url.pathname ||
        !url.pathname.endsWith('/') ||
        searches.includes(url.pathname)
      ) {
        throw new Error('Unexpected sitemap entry ' + href);
      }
      return url.pathname;
    });
  }
  const paths = sitemapPaths(sitemap);
  const index = await (await get('/sitemap-index.xml')).text();
  if (!index.includes('<loc>' + origin + '/sitemap-0.xml</loc>'))
    throw new Error('Invalid sitemap index');
  const sitemap0 = await (await get('/sitemap-0.xml')).text();
  const paths0 = sitemapPaths(sitemap0);
  if (
    paths0.length !== paths.length ||
    JSON.stringify([...paths0].sort()) !== JSON.stringify([...paths].sort())
  ) {
    throw new Error('Sitemap mismatch between /sitemap.xml and /sitemap-0.xml');
  }
  const required = [
    '/',
    '/en/',
    '/cv/',
    '/en/cv/',
    '/publicacoes/',
    '/en/publications/',
    '/trajetoria/',
    '/en/background/',
    '/privacidade/',
    '/en/privacy/',
    '/pesquisa/direito-a-cidade/',
    '/en/research/right-to-the-city/',
  ];
  for (const route of required) {
    if (!paths.includes(route)) throw new Error('Missing sitemap entry ' + route);
  }
  if (new Set(paths).size !== paths.length) throw new Error('Duplicate sitemap entries');
  const pages = [...paths.filter((p) => p !== '/'), ...searches];
  for (let i = 0; i < pages.length; i += 4) {
    await Promise.all(pages.slice(i, i + 4).map(checkPage));
  }

  const { languages } = await (await get('/pagefind/pagefind-entry.json')).json();
  const client = await (await get('/site-search.js')).text();
  if (!client.includes('/pagefind/pagefind.js')) throw new Error('Invalid search client');
  const engine = await (await get('/pagefind/pagefind.js')).text();
  if (!engine.includes('pagefind_version')) throw new Error('Invalid search script');
  for (const lang of ['en', 'pt']) {
    const entry = languages?.[lang];
    if (!entry?.hash || entry.page_count !== paths.filter((p) => language(p) === lang).length) {
      throw new Error('Incomplete search index for ' + lang);
    }
    const meta = await get('/pagefind/pagefind.' + entry.hash + '.pf_meta');
    if (
      meta.headers.get('content-type')?.includes('text/html') ||
      !(await meta.arrayBuffer()).byteLength
    ) {
      throw new Error('Invalid search index for ' + lang);
    }
    const pdf = Buffer.from(
      await (await get('/cv/norberto-knebel-' + lang + '.pdf')).arrayBuffer(),
    );
    if (pdf.subarray(0, 5).toString() !== '%PDF-' || !pdf.subarray(-24).includes('%%EOF')) {
      throw new Error('Invalid CV for ' + lang);
    }
    const socialImages = [
      `/og-image.${lang}.png`,
      ...['publications', 'background', 'cv', 'privacy', 'city', 'data', 'housing'].map(
        (card) => `/og/${lang}/${card}.png`,
      ),
    ];
    for (const image of socialImages) {
      const png = Buffer.from(await (await get(image)).arrayBuffer());
      if (
        png.length < 24 ||
        png.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a' ||
        png.subarray(-12).toString('hex') !== '0000000049454e44ae426082' ||
        png.readUInt32BE(16) !== 1200 ||
        png.readUInt32BE(20) !== 630
      ) {
        throw new Error('Invalid sharing image ' + image);
      }
    }
  }
  const manifest = await (await get('/site.webmanifest')).json();
  if (!Array.isArray(manifest?.icons) || manifest.icons.length < 2) {
    throw new Error('Invalid webmanifest');
  }
  for (const icon of ['/favicon.ico', '/favicon-96.png', '/icon-512.png']) {
    const res = await get(icon);
    const buf = Buffer.from(await res.arrayBuffer());
    if (icon.endsWith('.png')) {
      if (buf.length < 24 || buf.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') {
        throw new Error('Invalid PNG icon ' + icon);
      }
    } else if (buf.length < 6 || buf.readUInt16LE(0) !== 0 || buf.readUInt16LE(2) !== 1) {
      throw new Error('Invalid ICO icon ' + icon);
    }
  }
  const llms = await (await get('/llms.txt')).text();
  if (!llms.includes(origin + '/sitemap.xml') || !llms.includes(origin + '/publications.bib')) {
    throw new Error('Invalid llms.txt');
  }
  const expectedGaId = process.env.PUBLIC_GA_MEASUREMENT_ID?.trim() ?? '';
  const homeHtml = await (await get('/')).text();
  if (expectedGaId) {
    if (!homeHtml.includes(`data-analytics="${expectedGaId}"`)) {
      throw new Error('Missing expected GA4 measurement ID on /');
    }
  } else if (homeHtml.includes('data-analytics=')) {
    throw new Error('Unexpected GA4 markup on / when PUBLIC_GA_MEASUREMENT_ID is unset');
  }
  const bib = await (await get('/publications.bib')).text();
  if (!/^@\w+\{/.test(bib)) throw new Error('Invalid bibliography');
  const records = Array.from(bib.matchAll(/^@\w+\{[a-z]+\d{4}-([a-z0-9-]+),/gm), ([, id]) => id);
  for (const prefix of ['/publicacoes/', '/en/publications/']) {
    const pages = paths.filter((p) => p.startsWith(prefix) && p !== prefix);
    if (
      !records.length ||
      pages.length !== records.length ||
      !records.every((id) => pages.includes(prefix + id + '/'))
    )
      throw new Error('Bibliography mismatch on ' + prefix);
  }
  return pages.length + 1;
}

if (import.meta.main) {
  const revision = process.env.EXPECTED_REVISION;
  if (!/^[a-f0-9]{40}$/.test(revision ?? ''))
    throw new Error('EXPECTED_REVISION must be a full commit SHA');
  const base = process.env.PUBLIC_SITE_URL || origin;
  for (let attempt = 1; attempt <= 6; attempt++) {
    try {
      const count = await verifySite(base, revision);
      console.log('Verified ' + count + ' pages and both sets of assets at ' + revision);
      break;
    } catch (error) {
      if (attempt === 6) throw error;
      console.warn(error.message + '. Retrying in 15 seconds.');
      await delay(15_000);
    }
  }
}
