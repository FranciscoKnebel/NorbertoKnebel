import manifest from '../data/campaigns.json' with { type: 'json' };
import type { Lang, Localized } from '../types';

export const sources = manifest.sources;
export const media = manifest.media;

export type CampaignPage = keyof typeof manifest.destinations;

export const campaigns = Object.fromEntries(
  Object.entries(manifest.destinations).map(([page, entry]) => [page, entry.campaign]),
) as Record<CampaignPage, Localized>;

export const campaignPaths = Object.fromEntries(
  Object.entries(manifest.destinations).map(([page, entry]) => [page, entry.paths]),
) as Record<CampaignPage, Localized>;

const allowedSources = new Set<string>(sources);
const allowedMedia = new Set<string>(media);
const allowedCampaigns = new Set<string>(
  Object.values(campaigns).flatMap((pair) => Object.values(pair)),
);

// Never pass arbitrary URL values to GA4, even if the other UTM parameters are valid.
export function campaignFields(params: URLSearchParams) {
  const approved = (key: string, allowed: Set<string>) => {
    const value = params.get(key)?.trim().toLowerCase();
    return value && allowed.has(value) ? value : undefined;
  };
  return {
    campaign_source: approved('utm_source', allowedSources),
    campaign_medium: approved('utm_medium', allowedMedia),
    campaign_name: approved('utm_campaign', allowedCampaigns),
  };
}

export function buildCampaignUrl(
  origin: string,
  lang: Lang,
  page: CampaignPage,
  source: string,
  medium: string,
): string {
  const normalizedSource = source.trim().toLowerCase();
  const normalizedMedium = medium.trim().toLowerCase();
  if (!allowedSources.has(normalizedSource)) {
    throw new Error(`Invalid utm_source "${source}". Allowed: ${sources.join(', ')}`);
  }
  if (!allowedMedia.has(normalizedMedium)) {
    throw new Error(`Invalid utm_medium "${medium}". Allowed: ${media.join(', ')}`);
  }
  const url = new URL(campaignPaths[page][lang], origin);
  url.searchParams.set('utm_source', normalizedSource);
  url.searchParams.set('utm_medium', normalizedMedium);
  url.searchParams.set('utm_campaign', campaigns[page][lang]);
  return url.href;
}
