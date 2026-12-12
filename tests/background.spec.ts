import { expect, test } from '@playwright/test';
import { routes } from '../src/lib/i18n';
import { profile } from '../src/data/profile';
import activity from '../src/data/events.json' with { type: 'json' };
import { education, reviews } from '../src/data/trajectory';

for (const lang of ['pt', 'en'] as const) {
  test(
    'the background links to matching degrees, events, and profiles in ' + lang,
    async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(routes.home[lang] + '#career');
      await expect(page.locator('#career')).toContainText(/Knebel & Knebel (e trabalho|and work)/);
      await page.locator('#career a[href="' + routes.background[lang] + '"]').click();
      await expect(page.locator('#education ol li')).toHaveCount(education(lang).length);
      for (const item of education(lang)) {
        const section = page
          .locator('#education ol li')
          .filter({ has: page.getByRole('heading', { name: item.degree, exact: true }) });
        await expect(section).toContainText(item.title);
        await expect(section.locator('a').first()).toHaveAttribute('href', item.url);
      }
      await expect(page.locator('#practice a').first()).toHaveAttribute('href', profile.firm);
      await expect(page.locator('#media time')).toHaveCount(activity.interviews.length);
      await expect(page.locator('#reviews a')).toHaveCount(reviews.length);
      await page.locator('#events summary').click();
      await expect(page.locator('#events time:visible')).toHaveCount(activity.events.length);
      await page.locator('#education summary').first().click();
      await expect(page.locator('#education details[open]')).toContainText('Direito Ambiental');
    },
  );
}
