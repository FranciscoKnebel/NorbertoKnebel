import { createRequire } from 'node:module';
import { openSync } from 'fontkit';
import sharp from 'sharp';
import { profile } from '../data/profile';
import { topics } from '../data/topics';
import { ui } from '../data/ui';
import type { Lang, Localized } from '../types';

export type SocialCardKey =
  'home' | 'publications' | 'background' | 'cv' | 'privacy' | 'city' | 'data' | 'housing';

interface CardSpec {
  eyebrow: Localized;
  lines: Record<Lang, string[]>;
  alt: Localized;
}

const topicById = Object.fromEntries(topics.map((topic) => [topic.id, topic])) as Record<
  'city' | 'data' | 'housing',
  (typeof topics)[number]
>;

export const socialCards: Record<SocialCardKey, CardSpec> = {
  home: {
    eyebrow: profile.role,
    lines: {
      pt: ['Norberto', 'Knebel'],
      en: ['Norberto', 'Knebel'],
    },
    alt: {
      pt: `${profile.shortName} · ${profile.role.pt}`,
      en: `${profile.shortName} · ${profile.role.en}`,
    },
  },
  publications: {
    eyebrow: { pt: profile.shortName, en: profile.shortName },
    lines: {
      pt: [ui.pt.sections.publications],
      en: [ui.en.sections.publications],
    },
    alt: {
      pt: `${ui.pt.sections.publications} · ${profile.shortName}`,
      en: `${ui.en.sections.publications} · ${profile.shortName}`,
    },
  },
  background: {
    eyebrow: { pt: profile.shortName, en: profile.shortName },
    lines: {
      pt: [ui.pt.sections.career, 'acadêmica'],
      en: ['Academic', 'background'],
    },
    alt: {
      pt: `${ui.pt.sections.career} · ${profile.shortName}`,
      en: `${ui.en.sections.career} · ${profile.shortName}`,
    },
  },
  cv: {
    eyebrow: { pt: profile.shortName, en: profile.shortName },
    lines: {
      pt: [ui.pt.sections.cv, 'em HTML e PDF'],
      en: ['Curriculum', 'Vitae'],
    },
    alt: {
      pt: `${ui.pt.sections.cv} · ${profile.shortName}`,
      en: `${ui.en.sections.cv} · ${profile.shortName}`,
    },
  },
  privacy: {
    eyebrow: { pt: profile.shortName, en: profile.shortName },
    lines: {
      pt: [ui.pt.footer.privacy],
      en: [ui.en.footer.privacy],
    },
    alt: {
      pt: `${ui.pt.footer.privacy} · ${profile.shortName}`,
      en: `${ui.en.footer.privacy} · ${profile.shortName}`,
    },
  },
  city: {
    eyebrow: { pt: ui.pt.research.title, en: ui.en.research.title },
    lines: {
      pt: ['Direito', 'à cidade'],
      en: ['Right to', 'the city'],
    },
    alt: {
      pt: `${topicById.city.title.pt} · ${profile.shortName}`,
      en: `${topicById.city.title.en} · ${profile.shortName}`,
    },
  },
  data: {
    eyebrow: { pt: ui.pt.research.title, en: ui.en.research.title },
    lines: {
      pt: ['Tecnologia', 'e sociedade'],
      en: ['Technology', 'and society'],
    },
    alt: {
      pt: `${topicById.data.title.pt} · ${profile.shortName}`,
      en: `${topicById.data.title.en} · ${profile.shortName}`,
    },
  },
  housing: {
    eyebrow: { pt: ui.pt.research.title, en: ui.en.research.title },
    lines: {
      pt: ['Moradia', 'e clima'],
      en: ['Housing', 'and climate'],
    },
    alt: {
      pt: `${topicById.housing.title.pt} · ${profile.shortName}`,
      en: `${topicById.housing.title.en} · ${profile.shortName}`,
    },
  },
};

export const socialCardKeys = Object.keys(socialCards) as SocialCardKey[];
export const subpageCardKeys = socialCardKeys.filter(
  (key): key is Exclude<SocialCardKey, 'home'> => key !== 'home',
);

export function socialCardPath(card: SocialCardKey, lang: Lang): string {
  return card === 'home' ? `/og-image.${lang}.png` : `/og/${lang}/${card}.png`;
}

export function socialCardAlt(card: SocialCardKey, lang: Lang): string {
  return socialCards[card].alt[lang];
}

const paper = '#fbfaf7';
const ink = '#151f30';
const accent = '#eb4927';
const require = createRequire(import.meta.url);
const headingFont = openSync(
  require.resolve('@fontsource-variable/newsreader/files/newsreader-latin-standard-normal.woff2'),
);
const labelFont = openSync(require.resolve('@fontsource/geist/files/geist-latin-600-normal.woff'));
let cityOverlayPromise: Promise<Buffer> | undefined;

function getCityOverlay() {
  cityOverlayPromise ??= sharp('src/assets/guaiba.webp').resize(596).png().toBuffer();
  return cityOverlayPromise;
}

// Outlines keep the two local typefaces identical on developer machines and CI runners.
function renderLine(
  value: string,
  x: number,
  y: number,
  size: number,
  heading = false,
  maxWidth = 490,
) {
  const font = heading ? headingFont : labelFont;
  if (!('layout' in font)) throw new Error('Expected a single font');
  const { glyphs, positions, advanceWidth } = font.layout(value);
  const scale = Math.min(size / font.unitsPerEm, maxWidth / advanceWidth);
  let cursor = 0;
  const paths = glyphs.map((glyph, index) => {
    const pos = positions[index];
    const left = cursor + pos.xOffset;
    cursor += pos.xAdvance;
    return `<path transform="translate(${left} ${pos.yOffset})" d="${glyph.path.toSVG()}"/>`;
  });
  return `<g transform="translate(${x} ${y}) scale(${scale} ${-scale})">${paths.join('')}</g>`;
}

export async function renderSocialCard(card: SocialCardKey, lang: Lang, host: string) {
  const spec = socialCards[card];
  const lines = spec.lines[lang];
  const headingSize = card === 'home' ? 126 : lines.length === 1 ? 94 : 88;
  const headingStartY = lines.length === 1 ? 344 : card === 'home' ? 286 : 292;
  const headingStep = card === 'home' ? 117 : 102;
  const headingSvg = lines
    .map((text, index) =>
      renderLine(text, 60, headingStartY + index * headingStep, headingSize, true, 485),
    )
    .join('\n    ');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" fill="${ink}">
    <rect width="1200" height="630" fill="${paper}"/>
    <path fill="${accent}" d="M68 130h42v4H68Z"/>
    ${renderLine(spec.eyebrow[lang].toUpperCase(), 126, 140, 23, false, 430)}
    ${headingSvg}
    ${renderLine(host, 68, 514, 26, false, 480)}
  </svg>`;

  const city = await getCityOverlay();
  return sharp(Buffer.from(svg))
    .composite([{ input: city, blend: 'multiply', top: 110, left: 565 }])
    .png({ palette: true })
    .toBuffer();
}
