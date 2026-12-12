import { publications, isThesis, doiLink, type Publication, type Kind } from './publications';

const bibTypes: Record<Kind, string> = {
  article: 'article',
  conference: 'inproceedings',
  phd: 'phdthesis',
  masters: 'mastersthesis',
  chapter: 'incollection',
  translation: 'incollection',
  'thesis-abstract': 'article',
  column: 'misc',
};

function escapeBibTex(value: string): string {
  const replacements: Record<string, string> = {
    '\\': '\\textbackslash{}',
    '{': '\\{',
    '}': '\\}',
    '%': '\\%',
    '&': '\\&',
    '#': '\\#',
    _: '\\_',
    $: '\\$',
    '~': '\\textasciitilde{}',
    '^': '\\textasciicircum{}',
  };
  return value.replace(/[\\{}%&#_$~^]/g, (character) => replacements[character]);
}

function splitName(author: string) {
  const parts = author.split(' ');
  const surname = parts.splice(['Júnior', 'Neto'].includes(parts.at(-1)!) ? -2 : -1).join(' ');
  return { surname, given: parts.join(' ') };
}

function people(names: string[]) {
  return names
    .map((author) => {
      const { surname, given } = splitName(author);
      return escapeBibTex(surname + ', ' + given);
    })
    .join(' and ');
}

export function bibEntry(work: Publication) {
  const first = splitName(work.authors[0])
    .surname.normalize('NFD')
    .toLowerCase()
    .replace(/[^a-z]/g, '');
  const key = first + work.year + '-' + work.id;
  const kind = bibTypes[work.type];
  const fields: Record<string, string> = {
    author: people(work.authors),
    title: '{' + escapeBibTex(work.title) + '}',
    year: String(work.year),
  };
  if (work.editors) fields.editor = people(work.editors);
  if (work.translators) fields.translator = people(work.translators);
  const venue = escapeBibTex(work.venue);
  if (kind === 'article') fields.journal = venue;
  else if (isThesis(work)) {
    fields.school = venue;
    fields.type =
      work.type === 'phd' ? 'Tese (Doutorado em Direito)' : 'Dissertação (Mestrado em Direito)';
  } else if (kind === 'misc') fields.howpublished = venue;
  else fields.booktitle = venue;
  if (work.date) fields.date = work.date;
  if (work.issue) fields.number = escapeBibTex(work.issue);
  if (work.pages) {
    if (isThesis(work)) fields.pagetotal = work.pages;
    else if (work.pages.startsWith('e')) fields.eid = work.pages;
    else fields.pages = work.pages.replace(/^(\d+)-(\d+)$/, '$1--$2');
  }
  for (const field of ['volume', 'publisher', 'address', 'isbn', 'issn', 'doi'] as const) {
    if (work[field]) fields[field] = escapeBibTex(work[field]);
  }
  if (work.type === 'thesis-abstract') fields.note = 'Resumo de dissertação';
  if (work.format === 'abstract') fields.note = 'Resumo em anais';
  if (work.format === 'extended-abstract') fields.note = 'Resumo expandido em anais';
  // URI fields are read verbatim by BibLaTeX. Protect only field delimiters.
  fields.url = work.url.replace(/[{}\\\s]/g, encodeURIComponent);
  const lines = Object.entries(fields).map(([name, value]) => '  ' + name + ' = {' + value + '}');
  return '@' + kind + '{' + key + ',\n' + lines.join(',\n') + '\n}';
}
export const bibliography = publications.map(bibEntry);

export function reference(work: Publication) {
  const authors = work.authors.map((author) => {
    const { surname, given } = splitName(author);
    return surname.toUpperCase() + ', ' + given;
  });
  const parts = [authors.join(' & ') + '.', work.title.replace(/([^?!.])$/, '$1.')];
  if (work.translators) parts.push('Tradução de ' + work.translators.join(' e ') + '.');
  if (work.editors) {
    const role = work.publisher === 'CONPEDI' ? 'Coordenação de ' : 'Organização de ';
    parts.push(role + new Intl.ListFormat('pt-BR').format(work.editors) + '.');
  }
  if (isThesis(work)) {
    parts.push(
      work.type === 'phd' ? 'Tese (Doutorado em Direito).' : 'Dissertação (Mestrado em Direito).',
    );
  }
  if (work.format === 'abstract') parts.push('[Resumo].');
  if (work.format === 'extended-abstract') parts.push('[Resumo expandido].');
  if (work.type === 'thesis-abstract') parts.push('[Resumo de dissertação].');
  parts.push(
    [
      work.venue,
      work.publisher,
      work.address,
      work.volume && 'v. ' + work.volume,
      work.issue && 'n. ' + work.issue,
      work.pages &&
        (isThesis(work)
          ? work.pages + ' f.'
          : work.pages.startsWith('e')
            ? work.pages
            : 'p. ' + work.pages.replace('-', ' a ')),
      work.date && work.type === 'column' ? work.date.split('-').reverse().join('/') : work.year,
    ]
      .filter(Boolean)
      .join(', ') + '.',
  );
  parts.push(work.doi ? doiLink(work.doi) : work.url);
  return parts.join(' ');
}
