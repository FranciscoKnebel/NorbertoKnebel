import { test, expect } from '@playwright/test';
import { routes } from '../src/lib/i18n';

for (const lang of ['pt', 'en'] as const) {
  test('home in ' + lang, async ({ page }) => {
    const other = lang === 'pt' ? 'en' : 'pt';
    await page.goto(routes.home[lang]);
    await expect(page.locator('html')).toHaveAttribute('lang', lang);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Norberto Knebel');
    const footer = page.getByRole('contentinfo');
    await expect(footer.locator('a[href="mailto:norberto@knebel.inf.br"]')).toBeVisible();
    await expect(footer.getByRole('link', { name: 'Knebel & Knebel' })).toHaveAttribute(
      'href',
      'https://knebel.inf.br/',
    );
    await expect(footer).not.toContainText('Empório do Direito');
    await expect(footer.locator('a[href*="emporiododireito.com.br"]')).toHaveCount(0);
    await expect(page.locator('a[hreflang="' + other + '"]').first()).toHaveAttribute(
      'href',
      routes.home[other],
    );
  });
}
