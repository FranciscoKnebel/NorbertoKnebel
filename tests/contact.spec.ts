import { expect, test } from '@playwright/test';
import { hasSensitivePattern } from '../src/lib/contact-triage';

test('sensitive data detector blocks valid CPF, Luhn cards and credentials without false positives', () => {
  expect(hasSensitivePattern('Meu CPF: 52998224725')).toBe(true);
  expect(hasSensitivePattern('CPF 529.982.247-25')).toBe(true);
  expect(hasSensitivePattern('CPF: 529 982 247 25')).toBe(true);
  // Invalid CPF check digits and academic identifiers must not be blocked.
  expect(hasSensitivePattern('Codigo 123.456.789-00 e ORCID 0000-0003-0674-8872')).toBe(false);
  expect(hasSensitivePattern('ISBN 9786556481234 e ISSN 2178-2474')).toBe(false);
  expect(hasSensitivePattern('ISBN 9786557900284, 978-65-5790-028-4 e ISBN 9786581512170')).toBe(
    false,
  );
  expect(hasSensitivePattern('Palavras-chave: direito à cidade e LGPD.')).toBe(false);
  expect(hasSensitivePattern('Palavra-chave: participação social.')).toBe(false);
  expect(hasSensitivePattern('chave: minhaChaveSecreta123')).toBe(true);
  // Luhn-valid 16-digit test number, including with trailing expiry date or security code.
  expect(hasSensitivePattern('Cartao 4532 0151 1283 0366')).toBe(true);
  expect(hasSensitivePattern('Cartao 4532 0151 1283 0366 12/30')).toBe(true);
  expect(hasSensitivePattern('Cartao 4532 0151 1283 0366 123')).toBe(true);
  expect(hasSensitivePattern('Cartão 4532\u00a00151\u00a01283\u00a00366 12/30')).toBe(true);
  expect(hasSensitivePattern('Card 4532\u202f0151\u202f1283\u202f0366 123')).toBe(true);
  expect(hasSensitivePattern('Protocolo 4532 0151 1283 0367')).toBe(false);
  expect(hasSensitivePattern('senha: minhaSenha123')).toBe(true);
  expect(hasSensitivePattern('api_key=abc123456')).toBe(true);
  expect(hasSensitivePattern('API Key: abcdefg')).toBe(true);
  expect(hasSensitivePattern('X-API-Key: abcdefg')).toBe(true);
  expect(hasSensitivePattern('Bearer eyJhbGciOiJIUzI1NiJ9')).toBe(true);
  expect(hasSensitivePattern('Convite para palestra sobre LGPD em Porto Alegre.')).toBe(false);
});

test('email copy button recovers when Clipboard API is unavailable and when CDN obfuscates the email', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
  });
  await page.route('**/', async (route) => {
    const response = await route.fetch();
    const html = (await response.text()).replace(
      /href="mailto:norberto@knebel\.inf\.br"[^>]*>norberto@knebel\.inf\.br<\/a>/,
      'href="/cdn-cgi/l/email-protection#deadbeef"><span class="__cf_email__">[email&#160;protected]</span></a>',
    );
    await route.fulfill({ response, body: html });
  });

  await page.goto('/');
  const address = page.locator('#address');
  await expect(address).toHaveText('norberto@knebel.inf.br');
  await expect(address).toHaveAttribute('href', 'mailto:norberto@knebel.inf.br');

  const button = page.locator('#copy-address');
  await expect(button).toBeVisible();
  await button.click();
  await expect(page.locator('#contact .email [role="status"]')).not.toHaveText('');
});

test('fallback copy cleans up temporary textarea and restores focus when execCommand throws', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
    document.execCommand = () => {
      throw new Error('copy blocked');
    };
  });

  await page.goto('/');
  const disclosure = page.locator('details.triage-disclosure');
  await disclosure.locator('summary').click();
  const builder = page.locator('#contact-triage');
  await builder.locator('#triage-summary').fill('Convite para palestra sobre direito urbano.');
  const copyBtn = builder.locator('[data-triage-copy]');
  await copyBtn.focus();
  await copyBtn.click();

  await expect(builder.locator('[role="status"]')).toContainText('Selecione a prévia');
  await expect(page.locator('textarea[readonly]')).toHaveCount(0);
  await expect(copyBtn).toBeFocused();
});

test('contact triage builds a safe draft, prevents form submission and blocks sensitive patterns', async ({
  page,
}) => {
  await page.goto('/');
  const disclosure = page.locator('details.triage-disclosure');
  await disclosure.locator('summary').click();

  const builder = page.locator('#contact-triage');
  await expect(builder).toBeVisible();

  const copyBtn = builder.locator('[data-triage-copy]');
  const mailto = builder.locator('[data-triage-mailto]');
  const alertEl = builder.locator('[role="alert"]');

  await expect(copyBtn).toBeDisabled();
  await expect(mailto).toHaveAttribute('aria-disabled', 'true');
  await expect(mailto).toHaveAttribute('role', 'link');
  await expect(alertEl).toBeAttached();

  await builder.locator('#triage-org').fill('Universidade Federal');
  await builder.locator('#triage-org').press('Enter');
  expect(new URL(page.url()).search).toBe('');

  await builder.locator('#triage-summary').fill('Convite para banca de mestrado sobre moradia.');
  await expect(copyBtn).toBeEnabled();
  await expect(mailto).toHaveAttribute('href', /^mailto:norberto@knebel\.inf\.br\?subject=/);
  await expect(alertEl).toHaveText('');

  // Entering a valid CPF triggers the alert and blocks actions.
  await builder.locator('#triage-summary').fill('Seguem dados com CPF 529.982.247-25.');
  await expect(alertEl).not.toHaveText('');
  await expect(copyBtn).toBeDisabled();
  await expect(mailto).toHaveAttribute('aria-disabled', 'true');

  await builder.locator('#triage-summary').fill('4532\u00a00151\u00a01283\u00a00366 12/30');
  await expect(alertEl).not.toHaveText('');
  await expect(copyBtn).toBeDisabled();
  await expect(mailto).not.toHaveAttribute('href');

  // Clearing sensitive text restores the actions.
  await builder.locator('#triage-summary').fill('Convite para palestra sobre cidades e dados.');
  await expect(alertEl).toHaveText('');
  await expect(copyBtn).toBeEnabled();

  await builder.locator('[data-triage-reset]').click();
  await expect(copyBtn).toBeDisabled();
  await expect(mailto).toHaveAttribute('aria-disabled', 'true');
});

test.describe('contact guide without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('static checklist and direct email link stay readable without scripts', async ({ page }) => {
    await page.goto('/en/');
    await expect(page.locator('#address')).toHaveAttribute('href', 'mailto:norberto@knebel.inf.br');
    const disclosure = page.locator('details.triage-disclosure');
    await disclosure.locator('summary').click();
    await expect(disclosure.locator('.triage-guide li')).toHaveCount(4);
    await expect(page.locator('#contact-triage')).toBeHidden();
  });
});

test('language switcher keeps symmetric width in both locales', async ({ page }) => {
  const widths: number[] = [];
  for (const path of ['/', '/en/']) {
    await page.goto(path);
    const ptBox = await page.locator('header .languages a[lang="pt"]').boundingBox();
    const enBox = await page.locator('header .languages a[lang="en"]').boundingBox();
    expect(ptBox).not.toBeNull();
    expect(enBox).not.toBeNull();
    expect(Math.abs(ptBox!.width - enBox!.width)).toBeLessThanOrEqual(0.5);
    widths.push(ptBox!.width);
  }
  expect(Math.abs(widths[0] - widths[1])).toBeLessThanOrEqual(0.5);
});
