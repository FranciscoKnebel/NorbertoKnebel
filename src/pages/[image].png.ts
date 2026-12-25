import sharp from 'sharp';
import type { APIRoute } from 'astro';
import { renderSocialCard } from '../lib/social-cards';
import type { Lang } from '../types';

const icons = {
  'favicon-32': 32,
  'favicon-96': 96,
  'apple-touch-icon': 180,
  'icon-192': 192,
  'icon-512': 512,
};

export function getStaticPaths() {
  return [
    { params: { image: 'og-image.en' }, props: { lang: 'en' as Lang } },
    { params: { image: 'og-image.pt' }, props: { lang: 'pt' as Lang } },
    ...Object.entries(icons).map(([image, size]) => ({ params: { image }, props: { size } })),
  ];
}

export const GET: APIRoute = async ({ props, site }) => {
  const png = props.size
    ? await sharp('public/favicon.svg', { density: 720 })
        .resize(props.size, props.size)
        .png({ palette: true })
        .toBuffer()
    : await renderSocialCard('home', props.lang, site!.host);
  return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png' } });
};
