import { expect, test } from '@playwright/test';
import { topics } from '../src/data/topics';
import { publications, workById } from '../src/lib/publications';
import { workPath } from '../src/lib/i18n';

for (const topic of topics) {
  test('from the home page to the filtered catalogue for ' + topic.id, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/#research');
    await page.locator('#research').getByRole('link', { name: topic.title.pt }).click();
    await expect(page).toHaveURL(topic.paths.pt);
    for (const id of topic.readings) {
      expect(workById(id).topics).toContain(topic.id);
      await expect(page.locator('.publication a[href="' + workPath('pt', id) + '"]')).toBeVisible();
    }
    await page.getByRole('link', { name: 'English' }).click();
    await expect(page).toHaveURL(topic.paths.en);
    await expect(page.locator('h1')).toHaveText(topic.title.en);
    await page.getByRole('link', { name: /Works on this topic/ }).click();
    await expect(page.locator('select[name=topic]')).toHaveValue(topic.id);
    await expect(page.locator('.publication:visible')).toHaveCount(
      publications.filter((work) => work.topics.includes(topic.id)).length,
    );
  });
}
