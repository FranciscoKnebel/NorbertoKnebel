import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { routes } from '../src/lib/i18n';
import { readFileSync } from 'node:fs';

test('search indexes only content pages and loads lazily', async ({ page }) => {
  const files: string[] = [];
  page.on('request', (req) => files.push(req.url()));
  const index = JSON.parse(readFileSync('dist/pagefind/pagefind-entry.json', 'utf8'));
  expect(Object.keys(index.languages).sort()).toEqual(['en', 'pt']);
  expect(index.languages.en.page_count).toBe(index.languages.pt.page_count);
  expect(index.languages.pt.page_count).toBeGreaterThan(0);
  const sitemap = readFileSync('dist/sitemap-0.xml', 'utf8');
  expect(sitemap).not.toContain('/search/');
  expect(sitemap).not.toContain('/busca/');
  expect(sitemap.match(/<loc>/g)).toHaveLength(index.languages.en.page_count * 2);
  await page.goto('/');
  await page.locator('footer a[href="/busca/"]').click();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
  await expect(page.getByRole('searchbox')).toBeVisible();
  expect(files.filter((url) => url.includes('/pagefind/'))).toEqual([]);
});

for (const [lang, query, clear, none] of [
  ['pt', 'humaita', 'Limpar', 'Nenhum resultado encontrado.'],
  ['en', 'gentrification', 'Clear', 'No results found.'],
] as const) {
  test('search stays local and in the page language for ' + lang, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 770 });
    await page.route(/^https:/, (route) => route.abort());
    const requests: string[] = [];
    page.on('request', (req) => requests.push(req.url()));
    const path = routes.search[lang];
    await page.goto(path);
    const input = page.getByRole('searchbox');
    const hits = page.locator('#search-results');
    await input.fill(query);
    await input.press('Enter');
    await expect(
      hits.locator('a[href="' + routes.publications[lang] + 'gentrificacao-do-humaita/"]'),
    ).toBeVisible();
    const paths = await hits
      .locator('a')
      .evaluateAll((links) => links.map((a) => a.getAttribute('href')!));
    expect(paths.every((path) => path.startsWith('/en/') === (lang === 'en'))).toBe(true);
    await expect(page).toHaveURL(path);
    await expect(hits.locator('mark').first()).toBeVisible();
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme });
      const { violations } = await new AxeBuilder({ page }).include('#search-results').analyze();
      expect(
        violations.map(({ id, nodes }) => [
          id,
          nodes.map(({ target, failureSummary }) => [target, failureSummary]),
        ]),
        colorScheme,
      ).toEqual([]);
    }
    expect(requests.filter((url) => url.startsWith('https:') || url.includes(query))).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      320,
    );
    if (lang === 'pt') {
      await input.fill('Humaitá');
      await expect(hits.locator('a[href="/publicacoes/gentrificacao-do-humaita/"]')).toBeVisible();
    }
    await input.fill('zzzx987654321q');
    await expect(page.locator('main [role=status]')).toHaveText(none);
    await expect(hits.locator('li')).toHaveCount(0);
    await page.getByRole('button', { name: clear, exact: true }).click();
    await expect(input).toHaveValue('');
    await expect(input).toBeFocused();
    await expect(page.locator('main [role=status]')).toBeEmpty();
  });
}

test('clearing a running query prevents stale hits after the engine loads', async ({ page }) => {
  let release!: () => void;
  const blocked = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/pagefind/pagefind.js', async (route) => {
    await blocked;
    await route.continue();
  });
  await page.goto('/en/search/');
  const input = page.getByRole('searchbox');
  await input.fill('gentrification');
  await expect(page.locator('main [role=status]')).toHaveText('Searching…');
  await page.getByRole('button', { name: 'Clear', exact: true }).click();
  release();
  await input.fill('Bedin');
  await expect(page.locator('#search-results a[href="/en/background/#education"]')).toBeVisible();
  await expect(
    page.locator('#search-results a[href="/en/publications/gentrificacao-do-humaita/"]'),
  ).toHaveCount(0);
});

test('failed search still provides a path to publications', async ({ page }) => {
  await page.route('**/pagefind/pagefind.js', (route) => route.abort());
  await page.goto('/busca/');
  await page.getByRole('searchbox').fill('redes');
  await expect(page.locator('main [role=status]')).toContainText('indisponível');
  await page.locator('main a[href="/publicacoes/"]').click();
  await expect(page).toHaveURL('/publicacoes/');
});

test.describe('no client scripts', () => {
  test.use({ javaScriptEnabled: false });
  test('quick links are usable without a nonfunctional form', async ({ page }) => {
    await page.goto('/en/search/');
    await expect(page.getByRole('searchbox')).toHaveCount(0);
    await page.locator('main a[href="/en/cv/"]').click();
    await expect(page).toHaveURL('/en/cv/');
  });
});

test('results arrive in batches, with keyboard focus moved to the new items', async ({ page }) => {
  await page.goto('/busca/');
  const items = page.locator('#search-results li');
  await page.getByRole('searchbox').fill('direito');
  await expect(items).toHaveCount(10);
  await page.getByRole('button', { name: 'Mostrar mais resultados' }).click();
  await expect(items).toHaveCount(20);
  await expect(items.nth(10).locator('a')).toBeFocused();
  await page.getByRole('searchbox').fill('LGPD');
  await expect(
    page.locator('#search-results a[href="/publicacoes/titular-de-dados/"]'),
  ).toBeVisible();
  await expect(page.locator('#more')).toBeHidden();
});

for (const [lang, term, fragment] of [
  ['pt', 'Morus', 'sipe-2014'],
  ['en', 'Cisco', 'cybersecurity-essentials'],
  ['pt', 'Tributário', 'direito-tributario'],
] as const) {
  test(
    'a result for ' + term + ' reveals the matching item in the background',
    async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 820 });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(routes.search[lang]);
      await page.getByRole('searchbox').fill(term);
      const result = page.locator('#search-results a[href^="' + routes.background[lang] + '"]');
      const path = routes.background[lang] + '#' + fragment;
      await expect(result).toHaveAttribute('href', path);
      await result.click();
      await expect(page).toHaveURL(path);
      const target = page.locator('details[open] li#' + fragment);
      await expect(target).toContainText(term);
      await expect(target).toBeInViewport();
      const other = lang === 'pt' ? 'en' : 'pt';
      await page.locator('.languages a[hreflang="' + other + '"]').click();
      await expect(page).toHaveURL(routes.background[other] + '#' + fragment);
      await expect(target).toBeInViewport();
    },
  );
}

for (const path of ['/publicacoes/', '/busca/']) {
  test(
    'loading the controls leaves the content below them in place on ' + path,
    async ({ page }) => {
      await page.goto(path);
      await page.evaluate(() => document.fonts.ready);
      const form = page.getByRole('search');
      await expect(form).toBeVisible();
      const anchored = page.locator(path === '/busca/' ? 'main section' : '.results');
      const ready = await anchored.boundingBox();
      const off = await form.evaluate((el) => {
        el.setAttribute('inert', '');
        return getComputedStyle(el).visibility;
      });
      expect(off).toBe('hidden');
      expect((await anchored.boundingBox())?.y).toEqual(ready?.y);
    },
  );
}
