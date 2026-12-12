import type { Kind, Publication } from '../lib/publications';
import type { Localized, Lang } from '../types';
import { topics } from './topics';

export const kinds = {
  article: { pt: 'Artigo em periódico', en: 'Journal article' },
  conference: { pt: 'Trabalho em anais', en: 'Conference paper' },
  chapter: { pt: 'Capítulo de livro', en: 'Book chapter' },
  phd: { pt: 'Tese de doutorado', en: 'Doctoral thesis' },
  masters: { pt: 'Dissertação de mestrado', en: 'Master’s thesis' },
  translation: { pt: 'Tradução', en: 'Translation' },
  'thesis-abstract': { pt: 'Resumo de dissertação', en: 'Thesis abstract' },
  column: { pt: 'Coluna', en: 'Column' },
} satisfies Record<Kind, Localized>;

export const subjects = [
  ...topics,
  {
    id: 'law',
    title: { pt: 'Teoria e sociologia do direito', en: 'Legal theory and sociology of law' },
  },
] as const;
export function kindLabel(work: Publication, lang: Lang) {
  if (work.format === 'abstract') return lang === 'pt' ? 'Resumo em anais' : 'Conference abstract';
  if (work.format === 'extended-abstract')
    return lang === 'pt' ? 'Resumo expandido em anais' : 'Extended conference abstract';
  return kinds[work.type][lang];
}
export const catalog = {
  pt: {
    intro:
      'Explore os trabalhos por tema, ano ou tipo de publicação. Cada ficha reúne um resumo, a fonte e a referência para citação.',
    search: 'Busca no catálogo',
    placeholder: 'Título, autor ou DOI',
    type: 'Tipo',
    year: 'Ano',
    topic: 'Tema',
    any: 'Todos',
    clear: 'Limpar filtros',
    filter: 'Filtrar publicações',
    empty: 'Nenhum trabalho corresponde aos filtros. Tente outro termo ou limpe os filtros.',
    single: 'resultado',
    plural: 'resultados',
    download: 'Baixar catálogo em BibTeX',
    open: 'Abrir publicação',
    source: 'Consultar livro',
    account: 'A Editora Unijuí disponibiliza o livro gratuitamente mediante login.',
    coordination: 'Coordenação',
    citation: 'Como citar',
    copy: 'Copiar referência',
    bib: 'Baixar BibTeX',
    copied: 'Referência copiada',
    failed: 'Selecione a referência e copie o texto.',
    pdf: 'Ler em PDF',
    archive: 'Registro no OpenAlex',
    academia: 'Ver no Academia.edu',
    defense: 'Registro da defesa',
    thesis: 'Baixar tese na Unijuí',
    advisor: 'Orientação',
    translator: 'Tradução',
    related: 'Leituras relacionadas',
    published: 'Publicado em',
    institution: 'Instituição',
    date: 'Data da defesa',
    authors: 'Autoria',
    editor: 'Organização',
    themes: 'Temas',
  },
  en: {
    intro:
      'Explore the collection by topic, year or publication type. Each record includes a short summary, a link to the source and a citation.',
    search: 'Search the catalogue',
    placeholder: 'Title, author or DOI',
    type: 'Type',
    year: 'Year',
    topic: 'Topic',
    any: 'All',
    clear: 'Clear filters',
    filter: 'Filter publications',
    empty: 'No works match these filters. Try a different term or clear the filters.',
    single: 'result',
    plural: 'results',
    download: 'Download catalogue as BibTeX',
    open: 'Open publication',
    source: 'View book',
    account: 'Editora Unijuí offers the book for free after you sign in.',
    coordination: 'Volume coordinators',
    citation: 'How to cite',
    copy: 'Copy citation',
    bib: 'Download BibTeX',
    copied: 'Citation copied',
    failed: 'Select and copy the citation text.',
    pdf: 'Read PDF',
    archive: 'OpenAlex record',
    academia: 'View on Academia.edu',
    defense: 'Defence record',
    thesis: 'Download thesis from Unijuí',
    advisor: 'Supervisor',
    translator: 'Translation',
    related: 'Related reading',
    published: 'Published in',
    institution: 'Institution',
    date: 'Defence date',
    authors: 'By',
    editor: 'Edited by',
    themes: 'Topics',
  },
};
