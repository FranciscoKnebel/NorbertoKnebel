import { globSync, statSync } from 'node:fs';
import { expect, test } from '@playwright/test';

test('build emits only the two Latin WOFF2 files within the font budget', () => {
  const fonts = globSync('_astro/*.{woff,woff2}', { cwd: 'dist' }).sort();
  expect(fonts).toHaveLength(2);
  expect(fonts.every((file) => file.endsWith('.woff2'))).toBe(true);
  expect(fonts.some((file) => file.includes('geist-latin-wght-normal'))).toBe(true);
  expect(fonts.some((file) => file.includes('newsreader-latin-wght-normal'))).toBe(true);
  const totalBytes = fonts.reduce((sum, file) => sum + statSync('dist/' + file).size, 0);
  expect(totalBytes).toBeLessThanOrEqual(96 * 1024);
});

test('pages preload both local WOFF2 fonts without duplicate downloads', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (request) => {
    if (request.resourceType() === 'font') requests.push(new URL(request.url()).pathname);
  });

  for (const path of ['/', '/en/', '/publicacoes/', '/trajetoria/']) {
    requests.length = 0;
    await page.goto(path);
    await page.evaluate(() => document.fonts.ready);
    const hints = await page
      .locator('link[rel="preload"][as="font"][crossorigin]')
      .evaluateAll((links) =>
        links.map((link) => new URL((link as HTMLLinkElement).href).pathname),
      );
    expect(hints, path).toHaveLength(2);
    expect([...new Set(requests)].sort(), path).toEqual(hints.sort());
    expect(requests.length, path).toBe(2);
  }
});

test('key pages meet laboratory CLS <= 0.05 and LCP <= 2500ms on mobile and desktop', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'CLS and LCP observers are Chromium-specific');
  await page.route(/^https:/, (route) => route.abort());
  await page.addInitScript(() => {
    const vitals = { cls: 0, lcp: 0 };
    const collectCls = (entries: PerformanceEntryList) => {
      for (const entry of entries) {
        const shift = entry as PerformanceEntry & { hadRecentInput?: boolean; value?: number };
        if (!shift.hadRecentInput) vitals.cls += shift.value ?? 0;
      }
    };
    const collectLcp = (entries: PerformanceEntryList) => {
      const last = entries.at(-1);
      if (last) vitals.lcp = last.startTime;
    };
    const clsObserver = new PerformanceObserver((list) => collectCls(list.getEntries()));
    clsObserver.observe({ type: 'layout-shift', buffered: true });
    const lcpObserver = new PerformanceObserver((list) => collectLcp(list.getEntries()));
    lcpObserver.observe({ type: 'largest-contentful-paint', buffered: true });
    (
      window as unknown as {
        __vitals: typeof vitals;
        __flushVitals: () => typeof vitals;
      }
    ).__vitals = vitals;
    (window as unknown as { __flushVitals: () => typeof vitals }).__flushVitals = () => {
      collectCls(clsObserver.takeRecords());
      collectLcp(lcpObserver.takeRecords());
      return vitals;
    };
  });

  const routes = [
    '/',
    '/en/',
    '/publicacoes/',
    '/pesquisa/direito-a-cidade/',
    '/trajetoria/',
    '/cv/',
  ];
  for (const width of [390, 1366]) {
    await page.setViewportSize({ width, height: 844 });
    for (const path of routes) {
      await page.goto(path, { waitUntil: 'networkidle' });
      await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all([...document.images].map((img) => img.decode().catch(() => {})));
        await new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 250))),
        );
      });
      await expect
        .poll(
          () =>
            page.evaluate(
              () =>
                (window as unknown as { __flushVitals: () => { lcp: number } }).__flushVitals().lcp,
            ),
          { message: `${path} (${width}px) LCP` },
        )
        .toBeGreaterThan(0);
      const vitals = await page.evaluate(() =>
        (
          window as unknown as { __flushVitals: () => { cls: number; lcp: number } }
        ).__flushVitals(),
      );
      expect(vitals.cls, `${path} (${width}px) CLS`).toBeLessThanOrEqual(0.05);
      expect(vitals.lcp, `${path} (${width}px) LCP`).toBeLessThanOrEqual(2500);
    }
  }
});
