import { test, expect } from '@playwright/test';
import { routes } from '../src/lib/i18n';

for (const lang of ['pt', 'en'] as const) {
  test('home in ' + lang, async ({ page }) => {
    const other = lang === 'pt' ? 'en' : 'pt';
    await page.goto(routes.home[lang]);
    await expect(page.locator('html')).toHaveAttribute('lang', lang);
    await expect(page.getByRole('heading', { level: 1 })).toContainText(/Norberto.*Knebel/s);
    await expect(page.locator('a[href="mailto:norberto@knebel.inf.br"]').first()).toBeVisible();
    await expect(page.locator('a[hreflang="' + other + '"]').first()).toHaveAttribute(
      'href',
      routes.home[other],
    );
  });
}
