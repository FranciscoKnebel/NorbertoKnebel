import { expect, test } from '@playwright/test';
import { globSync, readFileSync } from 'node:fs';
import sharp from 'sharp';
import { jsonLd } from '../src/lib/structured-data';
import { localePaths, routes } from '../src/lib/i18n';
import { workById } from '../src/lib/publications';
import { socialCardKeys, socialCardPath } from '../src/lib/social-cards';
import { profile } from '../src/data/profile';

test('sharing assets and metadata use the active language and current identity', async ({
  page,
}) => {
  await page.route(/^https:/, (route) => route.abort());
  const base = 'https://norberto.knebel.inf.br';
  const sitemap = readFileSync('dist/sitemap.xml', 'utf8');
  expect(readFileSync('dist/robots.txt', 'utf8')).toContain(base + '/sitemap.xml');
  for (const [route, image] of [
    ['/en/', '/og-image.en.png'],
    ['/', '/og-image.pt.png'],
    ['/publicacoes/', '/og/pt/publications.png'],
    ['/en/publications/', '/og/en/publications.png'],
    ['/pesquisa/direito-a-cidade/', '/og/pt/city.png'],
    ['/en/research/right-to-the-city/', '/og/en/city.png'],
  ]) {
    await page.goto(route);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', base + route);
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
      'content',
      base + image,
    );
    await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute(
      'content',
      base + image,
    );
    expect(sitemap).toContain('href="' + base + route + '"');
  }
  await page.goto('/');
  const homeSchema = JSON.parse(
    (await page.locator('script[type="application/ld+json"]').textContent())!,
  );
  const graph = homeSchema['@graph'] as Array<Record<string, unknown>>;
  const website = graph.find((node) => node['@type'] === 'WebSite');
  const person = graph.find((node) => node['@type'] === 'Person');
  const profilePage = graph.find((node) => node['@type'] === 'ProfilePage');
  const firm = graph.find((node) => node['@type'] === 'Organization');
  expect(website?.['@id']).toEqual(base + '/#website');
  expect(person?.['@id']).toEqual(base + '/#person');
  expect(person?.sameAs).toContain('https://orcid.org/0000-0003-0674-8872');
  expect(firm?.['@id']).toEqual(base + '/#knebel-firm');
  expect(profilePage?.mainEntity).toEqual({ '@id': base + '/#person' });

  const llms = readFileSync('dist/llms.txt', 'utf8');
  expect(llms).toContain(profile.name);
  expect(llms).toContain(base + '/sitemap.xml');
  expect(llms).toContain(base + '/publications.bib');
  expect(llms).toContain(base + '/cv/norberto-knebel-pt.pdf');
  expect(llms).toContain(base + '/en/research/right-to-the-city/');
  expect(llms).not.toMatch(/[\u2013\u2014]/);

  for (const lang of ['pt', 'en'] as const) {
    for (const card of socialCardKeys) {
      const path = socialCardPath(card, lang);
      expect(await sharp('dist' + path).metadata(), path).toMatchObject({
        format: 'png',
        width: 1200,
        height: 630,
      });
    }
  }
  for (const [file, size] of [
    ['favicon-32.png', 32],
    ['favicon-96.png', 96],
    ['apple-touch-icon.png', 180],
    ['icon-192.png', 192],
    ['icon-512.png', 512],
  ] as const) {
    expect(await sharp(`dist/${file}`).metadata(), file).toMatchObject({
      width: size,
      height: size,
    });
  }
  const ico = readFileSync('dist/favicon.ico');
  expect(ico.readUInt16LE(0)).toBe(0);
  expect(ico.readUInt16LE(2)).toBe(1);
  expect(ico.readUInt16LE(4)).toBe(3);
});

test('404 offers bilingual recovery links and stays out of the index', async ({ page }) => {
  await page.route(/^https:/, (route) => route.abort());
  await page.goto('/404.html');
  await expect(page).toHaveTitle('Página não encontrada | Norberto Knebel');
  for (const href of [
    '/',
    '/publicacoes/',
    '/trajetoria/',
    '/cv/',
    '/en/',
    '/en/publications/',
    '/en/background/',
    '/en/cv/',
  ]) {
    await expect(page.locator(`main a[href="${href}"]`)).toBeVisible();
  }
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
  await expect(page.locator('link[rel="canonical"], link[rel="alternate"]')).toHaveCount(0);
  expect(readFileSync('dist/sitemap.xml', 'utf8')).not.toContain('/404');
  expect(readFileSync('dist/sitemap-0.xml', 'utf8')).not.toContain('/404');
});

test('locale pairs preserve a work identifier and JSON-LD keeps text inside the script', () => {
  for (const route of ['/en/publications/demo', '/publicacoes/demo/']) {
    expect(localePaths(route)).toEqual({ en: '/en/publications/demo/', pt: '/publicacoes/demo/' });
  }
  const node = { name: '</script><div>Research & teaching</div>' };
  expect(jsonLd(node)).not.toContain('<');
  expect(JSON.parse(jsonLd(node))).toEqual(node);
});

test('all translated pages point to the matching record and preserve contributor roles', async ({
  page,
}) => {
  const domain = 'norberto.knebel.inf.br';
  for (const path of ['CNAME', 'public/CNAME', 'dist/CNAME']) {
    expect(readFileSync(path, 'utf8').trim(), path).toEqual(domain);
  }
  const origin = 'https://' + domain;
  const files = globSync('**/index.html', { cwd: 'dist' });
  const heads = files.map(
    (file) => readFileSync('dist/' + file, 'utf8').split('</head>')[0] + '</head></html>',
  );
  const metadata = await page.evaluate(
    (heads) =>
      heads.map((html) => {
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const values = (name: string) =>
          Array.from(doc.getElementsByName(name), (el) => el.getAttribute('content'));
        const links = Array.from(doc.querySelectorAll<HTMLLinkElement>('link[rel="alternate"]'));
        const schema = doc.querySelector('script[type="application/ld+json"]')?.textContent;
        return {
          lang: doc.documentElement.lang,
          author: values('author'),
          canonical: doc.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href,
          alternates: Object.fromEntries(links.map((link) => [link.hreflang, link.href])),
          robots: values('robots'),
          title: values('citation_title'),
          authors: values('citation_author'),
          doi: values('citation_doi'),
          data: schema ? JSON.parse(schema) : null,
        };
      }),
    heads,
  );
  const indexed = [];
  for (const [i, head] of metadata.entries()) {
    const path = '/' + files[i].replace(/index\.html$/, '');
    const lang = path.startsWith('/en/') ? 'en' : 'pt';
    expect(head.lang, path).toEqual(lang);
    expect(head.author, path).toEqual([profile.name]);
    if (path === routes.search[lang]) {
      expect(head.robots, path).toEqual(['noindex']);
      expect(head.canonical, path).toBeUndefined();
      continue;
    }
    const { pt, en } = localePaths(path);
    expect(head.canonical, path).toEqual(origin + path);
    expect(head.alternates, path).toEqual({
      'pt-BR': origin + pt,
      en: origin + en,
      'x-default': origin + pt,
    });
    expect(head.robots, path).toEqual([]);
    indexed.push(head.canonical);
    const nodes = (head.data?.['@graph'] ?? []) as Array<Record<string, unknown>>;
    expect(
      nodes.some((node) => node['@type'] === 'WebSite' && node['@id'] === origin + '/#website'),
      path,
    ).toBe(true);
    if (path !== routes.home[lang]) {
      expect(
        nodes.some((node) => node['@type'] === 'BreadcrumbList'),
        path,
      ).toBe(true);
    }
    if (!path.startsWith(routes.publications[lang]) || path === routes.publications[lang]) continue;
    const work = workById(path.slice(routes.publications[lang].length, -1));
    const workNode = nodes.find((node) => node['@id'] === head.canonical + '#work') as {
      '@type': string;
      url: string;
      mainEntityOfPage: { '@id': string };
      inSupportOf?: string;
      isPartOf?: { '@type': string };
      author: Array<{ name: string }>;
      translator?: Array<{ name: string }>;
    };
    const webPageNode = nodes.find((node) => node['@id'] === head.canonical + '#webpage');
    expect(webPageNode?.mainEntity, path).toEqual({ '@id': head.canonical + '#work' });
    expect(workNode.mainEntityOfPage, path).toEqual({ '@id': head.canonical + '#webpage' });
    if (work.type === 'phd') {
      expect(workNode.inSupportOf, path).toBe(
        lang === 'pt' ? 'Doutorado em Direito' : 'PhD in Law',
      );
    } else if (work.type === 'masters') {
      expect(workNode.inSupportOf, path).toBe(
        lang === 'pt' ? 'Mestrado em Direito' : 'Master’s degree in Law',
      );
    } else if (work.isbn) {
      expect(workNode.isPartOf?.['@type'], path).toBe('Book');
    } else if (work.issn) {
      expect(workNode.isPartOf?.['@type'], path).toBe('Periodical');
    }
    expect(head.title, path).toEqual([work.title]);
    expect(head.authors, path).toEqual(work.authors);
    expect(head.doi, path).toEqual(work.doi ? [work.doi] : []);
    expect(workNode.url, path).toEqual(head.canonical);
    expect(
      workNode.author.map((person) => person.name),
      path,
    ).toEqual(work.authors);
    expect(
      workNode.translator?.map((person) => person.name),
      path,
    ).toEqual(work.translators);
  }
  const sitemap = readFileSync('dist/sitemap.xml', 'utf8');
  const locations = Array.from(sitemap.matchAll(/<loc>([^<]+)<\/loc>/g), (m) => m[1]);
  expect(indexed.sort()).toEqual(locations.sort());
  const sitemap0 = readFileSync('dist/sitemap-0.xml', 'utf8');
  const locations0 = Array.from(sitemap0.matchAll(/<loc>([^<]+)<\/loc>/g), (m) => m[1]);
  expect(indexed.sort()).toEqual(locations0.sort());
});
