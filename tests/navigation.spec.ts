import { expect, test } from '@playwright/test';

test('menu responds to keyboard, outside clicks and changes in width', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const menu = page.getByRole('button', { name: 'Menu' });
  const links = page.locator('#sections');
  await expect(links).toBeHidden();
  await menu.press('Enter');
  await expect(menu).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Tab');
  await expect(links.locator('a').first()).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(menu).toBeFocused();
  await expect(links).toBeHidden();
  await menu.click();
  await page.locator('h1').click();
  await expect(links).toBeHidden();
  await menu.click();
  await page.setViewportSize({ width: 1250, height: 740 });
  await expect(menu).toBeHidden();
  await expect(links).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(links).toBeHidden();
});
test('mobile menu stays in view when opened after scrolling, even on short screens', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const height of [844, 300]) {
    await page.setViewportSize({ width: 390, height });
    await page.goto('/publicacoes/');
    await page.evaluate(async () => {
      await document.fonts.ready;
      window.scrollTo(0, 1200);
    });
    const menu = page.locator('#menu');
    await expect(menu).toBeInViewport({ ratio: 1 });
    // Click at the current position so the automation does not scroll the sticky control.
    const box = (await menu.boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await expect(menu).toBeInViewport({ ratio: 1 });
    for (const link of await page.locator('#sections a').all()) {
      await page.keyboard.press('Tab');
      await expect(link).toBeFocused();
      await expect(link).toBeInViewport({ ratio: 1 });
    }
    await page.keyboard.press('Escape');
    await expect(menu).toBeFocused();
    await expect(menu).toBeInViewport({ ratio: 1 });
    expect(Math.abs((await page.evaluate(() => window.scrollY)) - 1200)).toBeLessThanOrEqual(1);
  }
});

test('language switch retains the current section and the chosen theme', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'light' });
  await page.goto('/');
  const button = page.locator('#theme');
  await button.click();
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('link', { name: 'Pesquisa', exact: true }).click();
  await page.getByRole('link', { name: 'English' }).click();
  await expect(page).toHaveURL('/en/#research');
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  await page.goto('/en/privacy/');
  await page.getByRole('link', { name: 'Português' }).click();
  await expect(page).toHaveURL('/privacidade/');
});
test('preference storage can be blocked', async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Blocked', 'SecurityError');
      },
    }),
  );
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  const theme = page.locator('#theme');
  await expect(theme).toHaveAttribute('aria-pressed', 'true');
  await theme.click();
  await expect(theme).toHaveAttribute('aria-pressed', 'false');
});
test('navigation stays usable with scripts disabled', async ({ browser, baseURL }) => {
  const page = await browser.newPage({
    javaScriptEnabled: false,
    baseURL,
    viewport: { width: 320, height: 760 },
  });
  await page.goto('/');
  await expect(page.locator('#sections')).toBeVisible();
  await expect(page.locator('#menu')).toBeHidden();
  await expect(page.locator('#theme')).toBeHidden();
  await page.locator('.languages [hreflang=en]').click();
  await expect(page).toHaveURL('/en/');
  await page.close();
});

test('the brand and language links include their visible names for voice navigation', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.locator('.brand')).toHaveText('NK');
  await expect(page.locator('.brand')).toHaveAccessibleName('NK, Norberto Knebel');
  await expect(page.locator('a[hreflang=pt]')).toHaveAccessibleName('PT, Português');
  await expect(page.locator('a[hreflang=en]')).toHaveAccessibleName('EN, English');
});
