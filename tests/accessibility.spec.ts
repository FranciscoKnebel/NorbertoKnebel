import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { globSync } from 'node:fs';

const routes = globSync('**/*.html', { cwd: 'dist' }).map(
  (file) => '/' + file.replace(/index\.html$/, ''),
);

for (const route of routes) {
  test(`accessible layout and anchors on ${route}`, async ({ page }) => {
    const failures: string[] = [];
    page.on('pageerror', (err) => failures.push(err.message));
    page.on('response', (response) => {
      if (response.status() >= 400 && route !== '/404.html')
        failures.push(response.url() + ' ' + response.status());
    });
    await page.route(/^https:/, (route) => {
      failures.push(route.request().url());
      return route.abort();
    });
    await page.setViewportSize({ width: 320, height: 900 });
    await page.goto(route);
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('main#main[tabindex="-1"]')).toHaveCount(1);
    await expect(page.locator('a.skip')).toHaveAttribute('href', '#main');
    const missing = await page
      .locator('a[href^="#"]')
      .evaluateAll((links) =>
        links
          .map((a) => a.getAttribute('href')!.slice(1))
          .filter((id) => !document.getElementById(decodeURIComponent(id))),
      );
    expect(missing).toEqual([]);
    await page.evaluate(() => document.fonts.ready);
    expect(failures).toEqual([]);
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      await page.evaluate(async (open) => {
        document.querySelectorAll('details').forEach((el) => {
          el.open = open;
        });
        await document.fonts.ready;
      }, colorScheme === 'dark');
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        320,
      );
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.map(({ id, nodes }) => [id, nodes.map((node) => node.target)])).toEqual([]);
    }
  });
}

test('internal links and their fragments resolve across the built site', async ({
  page,
  baseURL,
}) => {
  test.setTimeout(90000);
  const localFiles = new Set(globSync('**/*', { cwd: 'dist' }).map((file) => '/' + file));
  const targets = new Map<string, Set<string>>();
  const references: Array<[string, string]> = [];
  await page.route(/^https:/, (route) => route.abort());
  for (const path of routes) {
    await page.goto(path);
    const info = await page.evaluate(() => ({
      ids: Array.from(document.querySelectorAll('[id]'), (el) => el.id),
      files: Array.from(
        document.querySelectorAll<HTMLImageElement | HTMLScriptElement>('script[src],img[src]'),
        (el) => el.src,
      ),
      links: Array.from(
        document.querySelectorAll<HTMLAnchorElement>('a[href],link[href]'),
        (el) => el.href,
      ),
    }));
    targets.set(path, new Set(info.ids));
    for (const href of [...info.links, ...info.files]) references.push([path, href]);
  }
  const errors = [];
  for (const [from, href] of references) {
    const url = new URL(href);
    if (![new URL(baseURL!).origin, 'https://norberto.knebel.inf.br'].includes(url.origin))
      continue;
    const ids = targets.get(url.pathname);
    if (
      ids
        ? url.hash && !ids.has(decodeURIComponent(url.hash.slice(1)))
        : !localFiles.has(url.pathname)
    ) {
      errors.push({ from, href });
    }
  }
  expect(errors).toEqual([]);
});

const keyRoutes = [
  '/',
  '/en/',
  '/publicacoes/',
  '/en/publications/',
  '/pesquisa/direito-a-cidade/',
  '/en/research/right-to-the-city/',
  '/trajetoria/',
  '/en/background/',
  '/cv/',
  '/en/cv/',
  '/privacidade/',
  '/en/privacy/',
  '/busca/',
  '/en/search/',
  '/404.html',
];

for (const width of [768, 1366]) {
  test(`key routes pass axe-core with zero horizontal overflow at ${width}px`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.route(/^https:/, (route) => route.abort());
    await page.setViewportSize({ width, height: 900 });
    for (const route of keyRoutes) {
      await page.goto(route);
      await page.evaluate(() => document.fonts.ready);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
        `${route} (${width}px)`,
      ).toBeLessThanOrEqual(width);
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(
        violations.map(({ id, nodes }) => [id, nodes.map((node) => node.target)]),
        `${route} (${width}px)`,
      ).toEqual([]);
    }
  });
}

test('200% text zoom at 320px keeps zero horizontal overflow, scales hero heading and keeps menu reachable', async ({
  page,
}) => {
  await page.route(/^https:/, (route) => route.abort());
  await page.setViewportSize({ width: 320, height: 640 });

  await page.goto('/');
  const baseHeroSize = await page
    .locator('h1')
    .evaluate((el) => parseFloat(getComputedStyle(el).fontSize));

  for (const route of ['/', '/en/', '/publicacoes/', '/trajetoria/', '/cv/', '/privacidade/']) {
    await page.goto(route);
    await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
    await page.evaluate(() => document.fonts.ready);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
      `${route} (200% zoom at 320px)`,
    ).toBeLessThanOrEqual(320);
    await expect(page.locator('#address')).toBeVisible();
  }

  // Verify hero heading scales meaningfully with enlarged text and mobile menu links stay reachable inside 320x640.
  await page.goto('/');
  await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
  await page.evaluate(() => document.fonts.ready);
  const zoomedHeroSize = await page
    .locator('h1')
    .evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  expect(zoomedHeroSize).toBeGreaterThanOrEqual(baseHeroSize * 1.5);

  await page.locator('#menu').click();
  const navLinks = page.locator('#sections a');
  const count = await navLinks.count();
  for (let i = 0; i < count; i++) {
    await page.keyboard.press('Tab');
    const link = navLinks.nth(i);
    await expect(link).toBeFocused();
    await expect
      .poll(async () =>
        link.evaluate((el) => {
          const rect = el.getBoundingClientRect();
          return rect.top >= 0 && rect.bottom <= 641;
        }),
      )
      .toBe(true);
  }
});

test('keyboard skip link reaches main landmark directly', async ({ page }) => {
  await page.route(/^https:/, (route) => route.abort());
  await page.goto('/');
  await page.keyboard.press('Tab');
  await expect(page.locator('a.skip')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('main#main')).toBeFocused();
});
