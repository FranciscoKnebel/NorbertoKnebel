import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, rmSync } from 'node:fs';
import sirv from 'sirv';

const TEST_GA_ID = 'G-TEST123456';
const OUT_DIR = '.astro/test-ga4';

// Functional transport mock: processes queued and future dataLayer commands, honors consent and ga-disable,
// and dispatches real regional /g/collect beacons so network traffic can be asserted before and after revocation.
const mockGtagScript = (historyViews: boolean) => `
(() => {
  let consentGranted = false;
  let measurementId = '';
  let pageLocation = '';
  const processEntry = (entry) => {
    const args = Array.from(entry);
    const [cmd, arg1, arg2] = args;
    if (cmd === 'consent' && (arg1 === 'default' || arg1 === 'update') && arg2) {
      if (arg2.analytics_storage === 'granted') consentGranted = true;
      if (arg2.analytics_storage === 'denied') consentGranted = false;
    } else if (cmd === 'config' && typeof arg1 === 'string') {
      measurementId = arg1;
      pageLocation = arg2.page_location;
      if (arg2.send_page_view !== false) processEntry(['event', 'page_view']);
    } else if (cmd === 'event' && typeof arg1 === 'string') {
      const targetId = (arg2 && arg2.send_to) || measurementId;
      if (!consentGranted || window['ga-disable-' + targetId]) return;
      const url = new URL('https://region1.google-analytics.com/g/collect');
      url.searchParams.set('tid', targetId);
      url.searchParams.set('en', arg1);
      url.searchParams.set('dl', arg2?.page_location || pageLocation);
      fetch(url.href, { mode: 'no-cors' }).catch(() => {});
    }
  };
  // This is a stream setting independent of send_page_view. Simulate both configurations.
  if (${historyViews}) {
    const replace = history.replaceState.bind(history);
    history.replaceState = (...args) => {
      const previous = location.href;
      replace(...args);
      if (location.href !== previous) processEntry(['event', 'page_view', {page_location: location.href}]);
    };
  }
  const layer = window.dataLayer || [];
  for (const item of layer) processEntry(item);
  const origPush = layer.push.bind(layer);
  layer.push = (...items) => {
    const res = origPush(...items);
    for (const item of items) processEntry(item);
    return res;
  };
})();
`;

test('default build without PUBLIC_GA_MEASUREMENT_ID ships zero GA4 code or consent UI', async ({
  page,
}) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await page.goto('/');
  await expect(page.locator('#analytics')).toHaveCount(0);
  await expect(page.locator('button[aria-controls="analytics"]')).toHaveCount(0);
  const html = readFileSync('dist/index.html', 'utf8');
  expect(html).not.toContain('googletagmanager.com');
  expect(html).not.toContain('data-analytics');
  expect(requests.some((url) => /google-analytics|googletagmanager/.test(url))).toBe(false);
});

test.describe('GA4 with basic consent mode (isolated build)', () => {
  test.describe.configure({ mode: 'serial' });
  let server: ReturnType<typeof createServer>;
  let gaOrigin: string;

  test.beforeAll(async () => {
    test.setTimeout(90_000);
    rmSync(OUT_DIR, { recursive: true, force: true });
    execFileSync('npx', ['astro', 'build', '--outDir', OUT_DIR], {
      env: { ...process.env, PUBLIC_GA_MEASUREMENT_ID: TEST_GA_ID },
      stdio: 'pipe',
    });
    const handler = sirv(OUT_DIR, { single: false });
    server = createServer((req, res) => handler(req, res));
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('Failed to bind GA test server');
    gaOrigin = `http://127.0.0.1:${address.port}`;
  });

  test.afterAll(async () => {
    if (server) await new Promise<void>((resolve) => server.close(() => resolve()));
    rmSync(OUT_DIR, { recursive: true, force: true });
  });

  async function mountOnCanonicalOrigin(
    page: import('@playwright/test').Page,
    historyViews = false,
  ) {
    const tagRequests: string[] = [];
    const collectRequests: string[] = [];
    await page.route('https://norberto.knebel.inf.br/**', async (route) => {
      const target = new URL(route.request().url());
      const localUrl = new URL(target.pathname + target.search, gaOrigin).href;
      const response = await page.request.fetch(localUrl);
      await route.fulfill({ response });
    });
    await page.route(
      /^https:\/\/([^/]+\.)?(googletagmanager|google-analytics|analytics\.google)\.com\//,
      (route) => {
        const url = route.request().url();
        if (url.includes('/gtag/js')) {
          tagRequests.push(url);
          return route.fulfill({
            status: 200,
            contentType: 'application/javascript',
            body: mockGtagScript(historyViews),
          });
        }
        collectRequests.push(url);
        return route.fulfill({ status: 204, body: '' });
      },
    );
    return { tagRequests, collectRequests };
  }

  test('fires zero requests and zero cookies before consent and after decline without scrolling page', async ({
    page,
    context,
  }) => {
    const { tagRequests, collectRequests } = await mountOnCanonicalOrigin(page);
    await page.goto('https://norberto.knebel.inf.br/');

    const banner = page.locator('#analytics');
    await expect(banner).toBeVisible();
    expect(tagRequests).toEqual([]);
    expect(collectRequests).toEqual([]);
    expect((await context.cookies()).filter((cookie) => cookie.name.startsWith('_ga'))).toEqual([]);

    await banner.locator('[data-decline]').click();
    await expect(banner).toBeHidden();
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    expect(tagRequests).toEqual([]);
    expect(collectRequests).toEqual([]);

    await page.reload();
    await expect(banner).toBeHidden();
    expect(tagRequests).toEqual([]);
    expect(collectRequests).toEqual([]);
    expect((await context.cookies()).filter((cookie) => cookie.name.startsWith('_ga'))).toEqual([]);
  });

  test('executes gtag set before js, fires one canonical page_view, keeps scroll position and stops all traffic after revocation', async ({
    page,
    context,
  }) => {
    const { tagRequests, collectRequests } = await mountOnCanonicalOrigin(page);
    await page.goto(
      'https://norberto.knebel.inf.br/?utm_source=LinkedIn&utm_medium=Social&utm_campaign=institucional&utm_content=ignored&q=pii-secret',
    );

    const banner = page.locator('#analytics');
    await expect(banner).toBeVisible();
    await banner.locator('[data-accept]').click();
    await expect(banner).toBeHidden();
    // Initial acceptance must keep the visitor's reading position instead of jumping to the footer.
    expect(await page.evaluate(() => window.scrollY)).toBe(0);

    await expect.poll(() => tagRequests.length).toBe(1);
    expect(tagRequests[0]).toBe(`https://www.googletagmanager.com/gtag/js?id=${TEST_GA_ID}`);
    await expect.poll(() => collectRequests.length).toBe(1);
    expect(collectRequests[0]).toContain('en=page_view');

    const commands = await page.evaluate(() =>
      Array.from(window.dataLayer ?? [], (entry) => Array.from(entry)),
    );
    const setIndex = commands.findIndex(([cmd]) => cmd === 'set');
    const jsIndex = commands.findIndex(([cmd]) => cmd === 'js');
    const configIndex = commands.findIndex(([cmd]) => cmd === 'config');
    expect(setIndex).toBeGreaterThan(-1);
    expect(jsIndex).toBeGreaterThan(setIndex);
    expect(configIndex).toBeGreaterThan(jsIndex);

    const setPayload = commands[setIndex][1] as Record<string, unknown>;
    expect(setPayload).toMatchObject({
      send_page_view: false,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      page_location: 'https://norberto.knebel.inf.br/',
      campaign_source: 'linkedin',
      campaign_medium: 'social',
      campaign_name: 'institucional',
    });
    expect(JSON.stringify(commands)).not.toContain('pii-secret');
    expect(JSON.stringify(commands)).not.toContain('ignored');

    const pageViews = commands.filter(([cmd, name]) => cmd === 'event' && name === 'page_view');
    expect(pageViews).toHaveLength(1);
    expect(pageViews[0][2]).toMatchObject({
      send_to: TEST_GA_ID,
      site_language: 'pt-BR',
      content_group: 'home',
    });

    // Simulate cookies set by GA4 and test email copy + revocation cleanup.
    await context.addCookies([
      {
        name: '_ga',
        value: 'GA1.1.123456.7890',
        domain: 'norberto.knebel.inf.br',
        path: '/',
        secure: true,
      },
      {
        name: `_ga_${TEST_GA_ID.slice(2)}`,
        value: 'GS1.1.123456',
        domain: 'norberto.knebel.inf.br',
        path: '/',
        secure: true,
      },
    ]);

    await context.grantPermissions(['clipboard-read', 'clipboard-write'], {
      origin: 'https://norberto.knebel.inf.br',
    });
    await page.locator('#copy-address').click();
    await expect(page.locator('#contact .email [role="status"]')).toHaveText('E-mail copiado');
    await expect.poll(() => collectRequests.length).toBe(2);
    expect(collectRequests[1]).toContain('en=email_copy');

    const afterCopy = await page.evaluate(() =>
      Array.from(window.dataLayer ?? [], (entry) => Array.from(entry)),
    );
    expect(
      afterCopy.some(
        ([cmd, name, params]) =>
          cmd === 'event' &&
          name === 'email_copy' &&
          (params as Record<string, string>).link_position === 'footer',
      ),
    ).toBe(true);
    expect(JSON.stringify(afterCopy)).not.toContain('norberto@knebel.inf.br');

    // Clicking the disabled triage mailto link must NOT trigger email_click conversion.
    await page.locator('details.triage-disclosure summary').click();
    await page.locator('[data-triage-mailto]').click({ force: true });
    const afterDisabledTriage = await page.evaluate(() =>
      Array.from(window.dataLayer ?? [], (entry) => Array.from(entry)),
    );
    expect(
      afterDisabledTriage.some(([cmd, name]) => cmd === 'event' && name === 'email_click'),
    ).toBe(false);

    // Revoke via footer settings button (which should restore focus to the settings button).
    const settingsBtn = page.locator('button[aria-controls="analytics"]');
    await settingsBtn.click();
    await expect(banner).toBeVisible();
    await banner.locator('[data-decline]').click();
    await expect(banner).toBeHidden();
    await expect(settingsBtn).toBeFocused();

    const disabledFlag = await page.evaluate(
      (id) => (window as unknown as Record<string, unknown>)[`ga-disable-${id}`],
      TEST_GA_ID,
    );
    expect(disabledFlag).toBe(true);
    const remainingCookies = (await context.cookies()).filter((cookie) =>
      cookie.name.startsWith('_ga'),
    );
    expect(remainingCookies).toEqual([]);

    // Subsequent interactions BEFORE reload must produce ZERO additional collect beacons.
    const countAtRevoke = collectRequests.length;
    await page.locator('#copy-address').click();
    await page.waitForTimeout(150);
    expect(collectRequests.length).toBe(countAtRevoke);

    // Reloading after revocation must produce ZERO tag or collect requests.
    const tagCountAtRevoke = tagRequests.length;
    await page.reload();
    await expect(banner).toBeHidden();
    expect(tagRequests.length).toBe(tagCountAtRevoke);
    expect(collectRequests.length).toBe(countAtRevoke);
  });

  test('catalog routes preserve allowlisted UTMs for late consent even after filter normalization', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const cases = [
      {
        url: 'https://norberto.knebel.inf.br/publicacoes/?utm_source=linkedin&utm_medium=social&utm_campaign=publicacoes&q=moradia',
        canonical: 'https://norberto.knebel.inf.br/publicacoes/',
        expected: {
          campaign_source: 'linkedin',
          campaign_medium: 'social',
          campaign_name: 'publicacoes',
        },
      },
      {
        url: 'https://norberto.knebel.inf.br/en/publications/?utm_source=orcid&utm_medium=profile&utm_campaign=publications&q=housing',
        canonical: 'https://norberto.knebel.inf.br/en/publications/',
        expected: {
          campaign_source: 'orcid',
          campaign_medium: 'profile',
          campaign_name: 'publications',
        },
      },
    ];

    for (const item of cases) {
      await page.addInitScript(() => localStorage.clear());
      const { collectRequests } = await mountOnCanonicalOrigin(page);
      await page.goto(item.url);

      // Confirm filter-publications.ts normalized location.search (removing UTM parameters from the URL bar).
      expect(new URL(page.url()).searchParams.get('utm_source')).toBeNull();

      // Accept after normalization and confirm scroll position does not jump on mobile catalog.
      await page.locator('#analytics [data-accept]').click();
      await expect(page.locator('#analytics')).toBeHidden();
      expect(await page.evaluate(() => window.scrollY)).toBe(0);
      await expect.poll(() => collectRequests.length).toBe(1);

      const commands = await page.evaluate(() =>
        Array.from(window.dataLayer ?? [], (entry) => Array.from(entry)),
      );
      const setEntry = commands.find(([cmd]) => cmd === 'set');
      expect(setEntry?.[1]).toMatchObject({
        page_location: item.canonical,
        ...item.expected,
      });
      expect(JSON.stringify(commands)).not.toContain('moradia');
      expect(JSON.stringify(commands)).not.toContain('housing');

      await page.locator('#catalog-input').fill('local-only');
      await page.locator('#filters [name="year"]').selectOption({ index: 1 });
      expect(new URL(page.url()).searchParams.get('q')).toBe('local-only');
      await page.locator('#filters button[type="reset"]').click();
      await expect(page).toHaveURL(item.canonical);
      // Observe a subsequent beacon to ensure the transport is still active after all history changes.
      await page.evaluate(() => document.dispatchEvent(new Event('email-copied')));
      await expect
        .poll(() => collectRequests.map((url) => new URL(url).searchParams.get('en')))
        .toEqual(['page_view', 'email_copy']);
      for (const url of collectRequests) {
        expect(new URL(url).searchParams.get('dl')).toBe(item.canonical);
      }
      expect(await page.evaluate(() => JSON.stringify(window.dataLayer))).not.toContain(
        'local-only',
      );
    }
  });

  test('transport detects duplicate pageviews if history measurement is enabled in the stream', async ({
    page,
  }) => {
    const { collectRequests } = await mountOnCanonicalOrigin(page, true);
    await page.goto('https://norberto.knebel.inf.br/publicacoes/');
    await page.locator('#analytics [data-accept]').click();
    await expect.poll(() => collectRequests.length).toBe(1);
    await page.locator('#filters [name="year"]').selectOption({ index: 1 });
    await expect.poll(() => collectRequests.length).toBe(2);
    const duplicate = new URL(collectRequests[1]).searchParams;
    expect(duplicate.get('en')).toBe('page_view');
    expect(duplicate.get('dl')).toBe(page.url());
  });

  test('expired consent stops tracking and reopens the banner', async ({ page }) => {
    const { tagRequests, collectRequests } = await mountOnCanonicalOrigin(page);
    await page.addInitScript((id) => {
      localStorage.setItem(
        'nk:analytics:v1:' + id,
        JSON.stringify({ choice: 'granted', expires: Date.now() - 1000 }),
      );
    }, TEST_GA_ID);

    await page.goto('https://norberto.knebel.inf.br/');
    await expect(page.locator('#analytics')).toBeVisible();
    expect(tagRequests).toEqual([]);
    expect(collectRequests).toEqual([]);
  });

  test('noindex pages omit analytics UI and banner passes axe-core at 320px', async ({ page }) => {
    await mountOnCanonicalOrigin(page);
    await page.goto('https://norberto.knebel.inf.br/busca/');
    await expect(page.locator('#analytics')).toHaveCount(0);

    await page.setViewportSize({ width: 320, height: 900 });
    await page.goto('https://norberto.knebel.inf.br/');
    await expect(page.locator('#analytics')).toBeVisible();
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme });
      await page.evaluate(() => document.fonts.ready);
      const { violations } = await new AxeBuilder({ page }).include('#analytics').analyze();
      expect(violations, colorScheme).toEqual([]);
    }
  });
});
