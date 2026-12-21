import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const origin =
  'https://' + readFileSync(new URL('../public/CNAME', import.meta.url), 'utf8').trim();
const { sources, media, destinations } = JSON.parse(
  readFileSync(new URL('../src/data/campaigns.json', import.meta.url), 'utf8'),
);

function usage() {
  return [
    'Uso: npm run --silent campanha -- <idioma> <pagina> <origem> <midia>',
    '',
    'Idiomas: pt, en',
    'Paginas: ' + Object.keys(destinations).join(', '),
    'Origens (utm_source): ' + sources.join(', '),
    'Midias (utm_medium): ' + media.join(', '),
    '',
    'Exemplos:',
    '  npm run --silent campanha -- pt home linkedin social',
    '  npm run --silent campanha -- en publications orcid profile',
    '  npm run --silent campanha -- pt cv newsletter email',
  ].join('\n');
}

export function generateCampaignUrl(args) {
  if (!args.length || args.includes('--help') || args.includes('-h')) {
    return { help: usage() };
  }
  if (args.length !== 4) {
    throw new Error('Informe exatamente 4 argumentos: <idioma> <pagina> <origem> <midia>.');
  }
  const [lang, page, rawSource, rawMedium] = args.map((arg) => arg.trim().toLowerCase());
  if (lang !== 'pt' && lang !== 'en') {
    throw new Error(`Idioma invalido "${lang}". Use pt ou en.`);
  }
  const target = destinations[page];
  if (!target) {
    throw new Error(`Pagina invalida "${page}". Opcoes: ${Object.keys(destinations).join(', ')}.`);
  }
  if (!sources.includes(rawSource)) {
    throw new Error(`utm_source invalido "${rawSource}". Opcoes: ${sources.join(', ')}.`);
  }
  if (!media.includes(rawMedium)) {
    throw new Error(`utm_medium invalido "${rawMedium}". Opcoes: ${media.join(', ')}.`);
  }
  const url = new URL(target.paths[lang], origin);
  url.searchParams.set('utm_source', rawSource);
  url.searchParams.set('utm_medium', rawMedium);
  url.searchParams.set('utm_campaign', target.campaign[lang]);
  return { url: url.href };
}

if (fileURLToPath(import.meta.url) === process.argv[1]) {
  try {
    const result = generateCampaignUrl(process.argv.slice(2));
    console.log(result.help ?? result.url);
  } catch (error) {
    console.error(error.message);
    console.error('');
    console.error(usage());
    process.exitCode = 1;
  }
}
