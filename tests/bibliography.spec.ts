import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { bibliography, bibEntry, reference } from '../src/lib/bibliography';
import { publications, workById } from '../src/lib/publications';
import { profile } from '../src/data/profile';

test('the complete file matches each downloadable record', () => {
  const file = readFileSync('dist/publications.bib', 'utf8');
  expect(file).toEqual(bibliography.join('\n\n') + '\n');
  const keys = [...file.matchAll(/^@\w+\{([^,]+),/gm)].map((m) => m[1]);
  expect(new Set(keys).size).toBe(publications.length);
  for (const work of publications) {
    expect(readFileSync('dist/bib/' + work.id + '.bib', 'utf8')).toEqual(bibEntry(work) + '\n');
    expect(reference(work)).not.toContain('undefined');
    expect(work.authors.concat(work.translators ?? [])).toContain(profile.name);
  }
  const dois = publications.flatMap((w) => (w.doi ? [w.doi.toLowerCase()] : []));
  expect(dois.length).toBe(new Set(dois).size);
});

test('export preserves the editorial and translation credits and dissertation details', () => {
  const translation = bibEntry(workById('consciencia-juridica-japonesa'));
  expect(translation).toContain('author = {Murayama, Masayuki}');
  expect(translation).toContain(
    'translator = {Schwartz, Germano and Knebel, Norberto Milton Paiva}',
  );
  expect(bibEntry(workById('duas-dimensoes'))).toContain('pages = {133--146}');
  expect(bibEntry(workById('direito-de-vizinhanca'))).toContain('doi = {10.24067/rjfa7;18.2:1191}');
  expect(bibEntry(workById('cidades-inteligentes-e-participacao'))).toContain(
    '@phdthesis{knebel2021-',
  );
  expect(bibEntry(workById('gentrificacao-do-humaita'))).toContain(
    'school = {Universidade La Salle}',
  );
  expect(bibEntry(workById('resumo-humaita'))).toContain('note = {Resumo de dissertação}');
  expect(bibEntry(workById('direito-e-sociedade-em-batman'))).toContain(
    'Acosta Júnior, Jorge Alberto de Macedo',
  );
});

test('TeX values and URLs are escaped separately', () => {
  const entry = bibEntry({
    ...workById('duas-dimensoes'),
    title: 'Água & {Direito} #1_100%',
    url: 'https://example.org/{a}/_b?a=1&x=2%20~#part',
  });
  expect(entry).toContain('Água \\& \\{Direito\\} \\#1\\_100\\%');
  expect(entry).toContain('url = {https://example.org/%7Ba%7D/_b?a=1&x=2%20~#part}');
});

test('publication identifiers are valid across all record types', () => {
  const indexes = new Set<string>();
  for (const work of publications) {
    if (work.openAlex) {
      expect(indexes.has(work.openAlex)).toBe(false);
      indexes.add(work.openAlex);
    }
    if (work.issn) {
      const check = Array.from(
        work.issn.replace('-', ''),
        (digit, index) => (8 - index) * (digit === 'X' ? 10 : Number(digit)),
      );
      expect(check.reduce((a, b) => a + b, 0) % 11, work.id).toBe(0);
    }
    if (work.isbn) {
      const check = Array.from(work.isbn, (digit, index) => (index % 2 ? 3 : 1) * Number(digit));
      expect(check.reduce((a, b) => a + b, 0) % 10, work.id).toBe(0);
    }
    if (work.pdf) expect(work.pdf).not.toBe(work.url);
  }
});
test('the second CONPEDI volume is distinct from the third one cited on the inserted imprint page', () => {
  const paper = workById('presuncao-de-inocencia');
  expect(paper.isbn).toBe('9788555053597');
  expect(bibEntry(paper)).toContain('Guaragni, Fábio André and Ribeiro, Luiz Gustavo Gonçalves');
  expect(reference(paper)).toContain(
    'Coordenação de Fábio André Guaragni e Luiz Gustavo Gonçalves Ribeiro',
  );
  expect(bibEntry(workById('pratica-juridica'))).toContain('Shiraishi Neto, Joaquim');
});
