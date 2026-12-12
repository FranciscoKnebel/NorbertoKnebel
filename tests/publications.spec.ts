import { expect, test } from '@playwright/test';
import { publications, workById } from '../src/lib/publications';
import { workPath } from '../src/lib/i18n';
import { reference } from '../src/lib/bibliography';

test('catalogue combines accent-insensitive search with filters and keeps them in the URL', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/publicacoes/');
  const input = page.getByRole('searchbox');
  const count = page.locator('#filters [role=status]');
  await expect(count).toHaveText(publications.length + ' resultados');
  await input.fill('humaita');
  await expect(count).toHaveText('2 resultados');
  await page.locator('select[name=type]').selectOption('masters');
  await page.locator('select[name=topic]').selectOption('city');
  await page.locator('select[name=year]').selectOption('2017');
  await page.getByRole('button', { name: 'Buscar', exact: true }).click();
  await expect(count).toHaveText('1 resultado');
  await page.getByRole('link', { name: 'English' }).click();
  await expect(page).toHaveURL('/en/publications/?q=humaita&topic=city&type=masters&year=2017');
  await expect(count).toHaveText('1 result');
  await page.locator('article.publication:visible a').click();
  await expect(page).toHaveURL('/en/publications/gentrificacao-do-humaita/');
  await expect(page.locator('dl')).toContainText('Renata Almeida da Costa');
  await expect(page.getByRole('link', { name: 'Thesis abstract (2018)' })).toHaveAttribute(
    'href',
    '/en/publications/resumo-humaita/',
  );
  await page.goBack();
  await expect(count).toHaveText('1 result');
  await input.fill('no-matching-papers');
  await expect(page.locator('#empty')).toBeVisible();
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(input).toBeFocused();
  await expect(page).toHaveURL('/en/publications/');
  await expect(page.locator('article.publication:visible')).toHaveCount(publications.length);
});
test('the search accepts DOI punctuation and recovers from invalid URL parameters', async ({
  page,
}) => {
  const work = workById('direito-de-vizinhanca');
  await page.goto('/publicacoes/?year=unknown&topic=bad&type=404');
  await expect(page).toHaveURL('/publicacoes/');
  await expect(page.locator('[name=year]')).toHaveValue('');
  await page.getByRole('searchbox').fill(work.doi!);
  await expect(page.locator('.publication:visible a')).toHaveText(work.title);
});
test('the full citation can be copied and the BibTeX file downloaded', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const work = workById('social-participation');
  await page.goto(workPath('pt', work.id));
  await page.getByRole('button', { name: 'Copiar referência' }).click();
  await expect(page.locator('#cite [role=status]')).toHaveText('Referência copiada');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toEqual(reference(work));
  const file = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Baixar BibTeX' }).click();
  expect((await file).suggestedFilename()).toBe(work.id + '.bib');
  await page.getByText('BibTeX', { exact: true }).click();
  await expect(page.locator('pre')).toContainText(work.doi!);
});
test('the thesis uses the public university form without posting visitor data', async ({
  page,
}) => {
  await page.goto('/publicacoes/cidades-inteligentes-e-participacao/');
  const form = page.locator('form[method=post]');
  await expect(form).toHaveAttribute('action', /^https:\/\/virtual\.unijui\.edu\.br\//);
  expect(await form.evaluate((el) => [...new FormData(el as HTMLFormElement)])).toEqual([
    ['id_arquivo', '1945'],
    ['nome_arquivo', 'Norberto Milton Paiva Knebel.pdf'],
  ]);
  await expect(page.locator('#sections a[aria-current]')).toHaveText('Publicações');
});
test('works, source and citation are available without JavaScript', async ({
  browser,
  baseURL,
}) => {
  const page = await browser.newPage({ javaScriptEnabled: false, baseURL });
  await page.goto('/publicacoes/');
  await expect(page.locator('#filters')).toBeHidden();
  await expect(page.locator('article.publication:visible')).toHaveCount(publications.length);
  await page.locator('#consciencia-juridica-japonesa a').click();
  await expect(page.locator('dl')).toContainText('Masayuki Murayama');
  await expect(page.locator('dd').nth(1)).toContainText('Norberto Milton Paiva Knebel');
  await expect(page.locator('#reference')).toBeVisible();
  await expect(page.locator('#cite button')).toBeHidden();
  await expect(page.locator('meta[name=citation_author]')).toHaveCount(1);
  await page.close();
});
