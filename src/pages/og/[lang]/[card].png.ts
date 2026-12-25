import type { APIRoute } from 'astro';
import { renderSocialCard, subpageCardKeys, type SocialCardKey } from '../../../lib/social-cards';
import type { Lang } from '../../../types';

export function getStaticPaths() {
  const langs: Lang[] = ['pt', 'en'];
  return langs.flatMap((lang) =>
    subpageCardKeys.map((card) => ({
      params: { lang, card },
      props: { lang, card },
    })),
  );
}

export const GET: APIRoute = async ({ props, site }) => {
  const png = await renderSocialCard(props.card as SocialCardKey, props.lang as Lang, site!.host);
  return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png' } });
};
