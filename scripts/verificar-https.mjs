import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const host = readFileSync(new URL('../public/CNAME', import.meta.url), 'utf8').trim();
const site = new URL('https://' + host);
const paths = [
  '/',
  '/?utm_source=linkedin&utm_medium=social&utm_campaign=institucional',
  '/en/?utm_source=orcid&utm_medium=profile&utm_campaign=institutional&ref=a%2Fb',
];

// Each URL is checked independently without following Location automatically.
export async function checkHttps({ request = fetch, checkWww = false } = {}) {
  const errors = [];
  const notes = [];
  let checked = 0;

  for (const path of paths) {
    const canonical = new URL(path, site).href;
    const http = 'http://' + site.host + path;
    const www = 'https://www.' + site.host + path;
    const both = 'http://www.' + site.host + path;

    for (const url of checkWww ? [canonical, http, www, both] : [canonical, http]) {
      checked++;
      try {
        const response = await request(url, {
          redirect: 'manual',
          signal: AbortSignal.timeout(10_000),
        });
        await response.body?.cancel();
        if (url === canonical) {
          if (response.status !== 200) throw new Error(`HTTP ${response.status}, esperado 200`);
          continue;
        }
        if (![301, 308].includes(response.status)) {
          throw new Error(`HTTP ${response.status}, esperado 301 ou 308`);
        }
        const location = response.headers.get('location');
        if (!location) throw new Error('redirecionamento sem cabecalho Location');
        const next = new URL(location, url).href;
        if (next !== canonical && !(url === both && [http, www].includes(next))) {
          throw new Error(
            'destino diferente da URL HTTPS canonica com o caminho e a campanha originais',
          );
        }
      } catch (error) {
        errors.push(`${url} - ${error.message}`);
      }
    }
  }

  if (!checkWww) {
    notes.push(
      `Subdominio www.${site.host} nao e anunciado (4o nivel fora do Universal SSL); passe CHECK_WWW=1 se configurar certificado dedicado.`,
    );
  }

  return { checked, errors, notes };
}

if (fileURLToPath(import.meta.url) === process.argv[1]) {
  const checkWww = process.env.CHECK_WWW === '1';
  const { checked, errors, notes } = await checkHttps({ checkWww });
  console.log(`${checked} verificacoes de HTTPS, ${errors.length} divergencias.`);
  for (const note of notes) console.log('Nota: ' + note);
  for (const message of errors) console.error(message);
  if (errors.length) process.exitCode = 1;
}
