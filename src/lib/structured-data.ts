import { openAlexLink, type Publication, type Kind } from './publications';
import { kindLabel } from '../data/catalog';
import type { Lang } from '../types';
import { profile } from '../data/profile';
import { ui } from '../data/ui';
import { topics } from '../data/topics';
import { homePath, workPath, routes } from './i18n';

export function person(site: URL, lang: Lang) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Person',
    '@id': new URL('/#person', site).href,
    name: profile.name,
    alternateName: profile.shortName,
    url: new URL(homePath(lang), site).href,
    description: ui[lang].meta.description,
    jobTitle: profile.role[lang],
    knowsAbout: topics.map((topic) => topic.title[lang]),
    alumniOf: [
      'Universidade Regional do Noroeste do Estado do Rio Grande do Sul',
      'Universidade La Salle',
      'Faculdade de Desenvolvimento do Rio Grande do Sul',
    ].map((name) => ({ '@type': 'CollegeOrUniversity', name })),
    sameAs: Object.values(profile.profiles).map((link) => link.href),
  };
}

// Keep user-visible titles from accidentally ending the JSON-LD script.
export const jsonLd = (value: unknown) => JSON.stringify(value).replace(/</g, '\\u003c');

const schemas: Record<Kind, string> = {
  article: 'ScholarlyArticle',
  chapter: 'Chapter',
  conference: 'ScholarlyArticle',
  column: 'Article',
  translation: 'Chapter',
  'thesis-abstract': 'Article',
  phd: 'Thesis',
  masters: 'Thesis',
};

export function publicationList(works: Publication[], lang: Lang, site: URL) {
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    url: new URL(routes.publications[lang], site).href,
    numberOfItems: works.length,
    itemListElement: works.map(({ id }, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      url: new URL(workPath(lang, id), site).href,
    })),
  };
}

export function scholarlyWork(work: Publication, lang: Lang, site: URL) {
  function author(name: string) {
    return {
      '@type': 'Person',
      name,
      ...(name === profile.name ? { '@id': new URL('/#person', site).href } : {}),
    };
  }
  const schema = schemas[work.type];
  return {
    '@context': 'https://schema.org',
    '@type': schema,
    url: new URL(workPath(lang, work.id), site).href,
    name: work.title,
    description: work.summary[lang],
    genre: kindLabel(work, lang),
    author: work.authors.map(author),
    translator: work.translators?.map(author),
    datePublished: work.date ?? String(work.year),
    sameAs: work.openAlex ? [work.url, openAlexLink(work.openAlex)] : work.url,
    inLanguage: work.lang,
    encoding: work.pdf
      ? { '@type': 'MediaObject', encodingFormat: 'application/pdf', contentUrl: work.pdf }
      : undefined,
    identifier: work.doi
      ? { '@type': 'PropertyValue', propertyID: 'DOI', value: work.doi }
      : undefined,
    ...(schema === 'Thesis'
      ? {
          sourceOrganization: { '@type': 'CollegeOrUniversity', name: work.venue },
          thesisDegree: kindLabel(work, lang),
        }
      : {
          isPartOf: {
            '@type':
              schema === 'Chapter'
                ? 'Book'
                : work.type === 'article'
                  ? 'Periodical'
                  : 'CreativeWork',
            name: work.venue,
            editor: work.editors?.map(author),
            issn: work.issn,
            isbn: work.isbn,
          },
        }),
  };
}
