import { expect, test } from '@playwright/test';
import {
  buildCampaignUrl,
  campaignFields,
  campaigns,
  type CampaignPage,
} from '../src/lib/campaigns';
import { generateCampaignUrl } from '../scripts/campanha.mjs';

test('campaignFields accepts only allowlisted UTM parameters and normalizes case', () => {
  const valid = campaignFields(
    new URLSearchParams(
      'utm_source=LinkedIn&utm_medium=Social&utm_campaign=DIREITO_A_CIDADE&utm_content=ignored&q=secret',
    ),
  );
  expect(valid).toEqual({
    campaign_source: 'linkedin',
    campaign_medium: 'social',
    campaign_name: 'direito_a_cidade',
  });

  const invalid = campaignFields(
    new URLSearchParams('utm_source=random&utm_medium=banner&utm_campaign=custom'),
  );
  expect(invalid).toEqual({
    campaign_source: undefined,
    campaign_medium: undefined,
    campaign_name: undefined,
  });
});

test('buildCampaignUrl and CLI generate canonical campaign URLs and reject unknown values', () => {
  expect(
    buildCampaignUrl('https://norberto.knebel.inf.br', 'pt', 'city', 'LinkedIn', 'Social'),
  ).toBe(
    'https://norberto.knebel.inf.br/pesquisa/direito-a-cidade/?utm_source=linkedin&utm_medium=social&utm_campaign=direito_a_cidade',
  );

  expect(generateCampaignUrl(['en', 'publications', 'orcid', 'profile'])).toEqual({
    url: 'https://norberto.knebel.inf.br/en/publications/?utm_source=orcid&utm_medium=profile&utm_campaign=publications',
  });

  expect(generateCampaignUrl(['--help']).help).toContain('npm run --silent campanha');
  expect(() => generateCampaignUrl(['pt', 'home', 'desconhecido', 'social'])).toThrow(
    /utm_source invalido/,
  );
  expect(() => generateCampaignUrl(['pt', 'home', 'linkedin', 'invalido'])).toThrow(
    /utm_medium invalido/,
  );

  // Exhaustive parity between TypeScript library and Node CLI across all destinations and locales.
  for (const page of Object.keys(campaigns) as CampaignPage[]) {
    for (const lang of ['pt', 'en'] as const) {
      const expected = buildCampaignUrl(
        'https://norberto.knebel.inf.br',
        lang,
        page,
        'linkedin',
        'social',
      );
      expect(generateCampaignUrl([lang, page, 'linkedin', 'social']).url, `${lang}:${page}`).toBe(
        expected,
      );
    }
  }
});
