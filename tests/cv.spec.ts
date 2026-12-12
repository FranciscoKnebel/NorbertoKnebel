import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { routes } from '../src/lib/i18n';
import { profile } from '../src/data/profile';
import { education } from '../src/data/trajectory';

function expectTwoPages(bytes: Buffer) {
  expect(bytes.subarray(0, 5).toString()).toBe('%PDF-');
  expect(bytes.toString('latin1').match(/\/Type\s*\/Page\b/g)).toHaveLength(2);
}

for (const lang of ['en', 'pt'] as const) {
  const home = routes.home[lang];
  test('print the ' + lang + ' CV without navigation', async ({ page }) => {
    await page.goto(home);
    await page.locator('#career a[href="' + routes.cv[lang] + '"]').click();
    await expect(page).toHaveURL(home + 'cv/');
    await expect(page.locator('h1')).toContainText(profile.name);
    for (const item of education(lang)) {
      await expect(page.locator('main')).toContainText(item.title);
    }
    await expect(page.locator('#print-cv')).toBeVisible();
    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('nav')).toBeHidden();
    await expect(page.locator('footer')).toBeHidden();
    await expect(page.locator('#print-cv')).toBeHidden();
    await page.evaluate(() => document.fonts.ready);
    expectTwoPages(await page.pdf({ preferCSSPageSize: true }));
  });

  test.describe('download ' + lang + ' without client scripts', () => {
    test.use({ javaScriptEnabled: false });
    test('the link serves the localized two-page PDF with embedded fonts', async ({ page }) => {
      await page.goto(home + 'cv/');
      await expect(page.locator('#print-cv')).toBeHidden();
      const link = page.locator('main a[download]');
      const name = 'norberto-knebel-' + lang + '.pdf';
      await expect(link).toHaveAttribute('href', '/cv/' + name);
      const saved = page.waitForEvent('download');
      await link.click();
      const file = await saved;
      expect(file.suggestedFilename()).toBe(name);
      const bytes = await readFile(await file.path());
      expectTwoPages(bytes);
      const pdf = bytes.toString('latin1');
      expect(pdf).toContain('/FontFile2');
      expect(pdf).toContain(profile.profiles.orcid.href);
      expect(pdf).toContain(profile.profiles.lattes.href);
      expect(pdf).toContain('norberto.knebel.inf.br' + routes.publications[lang]);
    });
  });
}
