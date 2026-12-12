import { createRequire } from 'node:module';
import { openSync } from 'fontkit';
import sharp from 'sharp';
import type { APIRoute } from 'astro';
import { profile } from '../data/profile';
import type { Lang } from '../types';

const icons = { 'favicon-32': 32, 'apple-touch-icon': 180, 'icon-192': 192, 'icon-512': 512 };
export function getStaticPaths() {
  return [
    { params: { image: 'og-image.en' }, props: { lang: 'en' } },
    { params: { image: 'og-image.pt' }, props: { lang: 'pt' } },
    ...Object.entries(icons).map(([image, size]) => ({ params: { image }, props: { size } })),
  ];
}

const paper = '#fbfaf7';
const ink = '#151f30';
const accent = '#eb4927';

// Outlines keep the two local typefaces identical on developer machines and CI runners.
function line(value: string, x: number, y: number, size: number, heading = false) {
  const file = heading
    ? '@fontsource-variable/newsreader/files/newsreader-latin-standard-normal.woff2'
    : '@fontsource/geist/files/geist-latin-600-normal.woff';
  const font = openSync(createRequire(import.meta.url).resolve(file));
  if (!('layout' in font)) throw new Error('Expected a single font');
  const { glyphs, positions, advanceWidth } = font.layout(value);
  const scale = Math.min(size / font.unitsPerEm, 490 / advanceWidth);
  let cursor = 0;
  const paths = glyphs.map((glyph, index) => {
    const pos = positions[index];
    const left = cursor + pos.xOffset;
    cursor += pos.xAdvance;
    return `<path transform="translate(${left} ${pos.yOffset})" d="${glyph.path.toSVG()}"/>`;
  });
  return `<g transform="translate(${x} ${y}) scale(${scale} ${-scale})">${paths.join('')}</g>`;
}

async function preview(lang: Lang, host: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" fill="${ink}">
    <rect width="1200" height="630" fill="${paper}"/>
    <path fill="${accent}" d="M68 130h42v4H68Z"/>
    ${line(profile.role[lang].toUpperCase(), 126, 140, 23)}
    ${line('Norberto', 60, 286, 126, true)}
    ${line('Knebel', 60, 403, 126, true)}
    <circle cx="439" cy="392" r="11" fill="${accent}"/>
    ${line(host, 68, 514, 26)}
  </svg>`;
  const city = await sharp('src/assets/guaiba.webp').resize(596).png().toBuffer();
  return sharp(Buffer.from(svg)).composite([
    { input: city, blend: 'multiply', top: 110, left: 565 },
  ]);
}

export const GET: APIRoute = async ({ props, site }) => {
  const source = props.size
    ? sharp('public/favicon.svg', { density: 720 }).resize(props.size, props.size)
    : await preview(props.lang, site!.host);
  const png = await source.png({ palette: true }).toBuffer();
  return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png' } });
};
