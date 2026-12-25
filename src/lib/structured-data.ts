import { openAlexLink, type Publication, type Kind } from './publications';
import { kindLabel } from '../data/catalog';
import type { Lang } from '../types';
import { profile } from '../data/profile';
import { ui } from '../data/ui';
import { topics } from '../data/topics';
import { thesisDegrees } from '../data/trajectory';
import { homePath, hreflangs, routes, workPath } from './i18n';

export const websiteId = (site: URL) => new URL('/#website', site).href;
export const personId = (site: URL) => new URL('/#person', site).href;
export const firmId = (site: URL) => new URL('/#knebel-firm', site).href;

export function websiteNode(site: URL) {
  return {
    '@type': 'WebSite',
    '@id': websiteId(site),
    url: new URL('/', site).href,
    name: profile.name,
    alternateName: profile.shortName,
    inLanguage: [hreflangs.pt, hreflangs.en],
    publisher: { '@id': personId(site) },
  };
}

export function firmNode(site: URL) {
  return {
    '@type': 'Organization',
    '@id': firmId(site),
    name: 'Knebel & Knebel',
    url: profile.firm,
  };
}

export function person(site: URL, lang: Lang) {
  return {
    '@type': 'Person',
    '@id': personId(site),
    name: profile.name,
    alternateName: profile.shortName,
    url: new URL(homePath(lang), site).href,
    image: new URL('/icon-512.png', site).href,
    description: ui[lang].meta.description,
    jobTitle: profile.role[lang],
    worksFor: { '@id': firmId(site) },
    knowsAbout: topics.map((topic) => topic.title[lang]),
    alumniOf: [
      'Universidade Regional do Noroeste do Estado do Rio Grande do Sul',
      'Universidade La Salle',
      'Faculdade de Desenvolvimento do Rio Grande do Sul',
    ].map((name) => ({ '@type': 'CollegeOrUniversity', name })),
    contactPoint: {
      '@type': 'ContactPoint',
      contactType: lang === 'pt' ? 'contato profissional e acadêmico' : 'professional and academic',
      email: profile.email,
      availableLanguage: ['pt-BR', 'en'],
    },
    sameAs: Object.values(profile.profiles).map((link) => link.href),
  };
}

export function breadcrumb(
  items: Array<{ name: string; path: string }>,
  site: URL,
  pageUrl: string,
) {
  return {
    '@type': 'BreadcrumbList',
    '@id': pageUrl + '#breadcrumb',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: new URL(item.path, site).href,
    })),
  };
}

export function homeGraph(site: URL, lang: Lang) {
  const url = new URL(homePath(lang), site).href;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      websiteNode(site),
      firmNode(site),
      person(site, lang),
      {
        '@type': 'ProfilePage',
        '@id': url + '#webpage',
        url,
        name: profile.name + ' | ' + profile.role[lang],
        description: ui[lang].meta.description,
        inLanguage: hreflangs[lang],
        isPartOf: { '@id': websiteId(site) },
        mainEntity: { '@id': personId(site) },
      },
    ],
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

export function publicationList(works: Publication[], lang: Lang, site: URL, description: string) {
  const url = new URL(routes.publications[lang], site).href;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      websiteNode(site),
      breadcrumb(
        [
          { name: ui[lang].nav.home, path: homePath(lang) },
          { name: ui[lang].sections.publications, path: routes.publications[lang] },
        ],
        site,
        url,
      ),
      {
        '@type': 'CollectionPage',
        '@id': url + '#webpage',
        url,
        name: ui[lang].sections.publications + ' | ' + profile.shortName,
        description,
        inLanguage: hreflangs[lang],
        isPartOf: { '@id': websiteId(site) },
        about: { '@id': personId(site) },
        breadcrumb: { '@id': url + '#breadcrumb' },
        mainEntity: {
          '@type': 'ItemList',
          url,
          numberOfItems: works.length,
          itemListElement: works.map(({ id }, i) => ({
            '@type': 'ListItem',
            position: i + 1,
            url: new URL(workPath(lang, id), site).href,
          })),
        },
      },
    ],
  };
}

export function scholarlyWork(work: Publication, lang: Lang, site: URL) {
  function author(name: string) {
    return {
      '@type': 'Person',
      name,
      ...(name === profile.name ? { '@id': personId(site) } : {}),
    };
  }
  const schema = schemas[work.type];
  const url = new URL(workPath(lang, work.id), site).href;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      websiteNode(site),
      breadcrumb(
        [
          { name: ui[lang].nav.home, path: homePath(lang) },
          { name: ui[lang].sections.publications, path: routes.publications[lang] },
          { name: work.shortTitle[lang], path: workPath(lang, work.id) },
        ],
        site,
        url,
      ),
      {
        '@type': 'WebPage',
        '@id': url + '#webpage',
        url,
        name: work.shortTitle[lang] + ' (' + work.year + ') | ' + profile.shortName,
        description: work.summary[lang],
        inLanguage: hreflangs[lang],
        isPartOf: { '@id': websiteId(site) },
        breadcrumb: { '@id': url + '#breadcrumb' },
        mainEntity: { '@id': url + '#work' },
      },
      {
        '@type': schema,
        '@id': url + '#work',
        url,
        mainEntityOfPage: { '@id': url + '#webpage' },
        name: work.title,
        description: work.summary[lang],
        genre: kindLabel(work, lang),
        author: work.authors.map(author),
        translator: work.translators?.map(author),
        datePublished: work.date ?? String(work.year),
        sameAs: work.openAlex ? [work.url, openAlexLink(work.openAlex)] : work.url,
        inLanguage: work.lang === 'pt' ? 'pt-BR' : 'en',
        encoding: work.pdf
          ? { '@type': 'MediaObject', encodingFormat: 'application/pdf', contentUrl: work.pdf }
          : undefined,
        identifier: work.doi
          ? { '@type': 'PropertyValue', propertyID: 'DOI', value: work.doi }
          : undefined,
        ...(schema === 'Thesis'
          ? {
              sourceOrganization: { '@type': 'CollegeOrUniversity', name: work.venue },
              inSupportOf: thesisDegrees[work.type === 'phd' ? 'phd' : 'masters'][lang],
            }
          : {
              isPartOf: {
                '@type':
                  schema === 'Chapter' || Boolean(work.isbn)
                    ? 'Book'
                    : work.type === 'article' ||
                        work.type === 'thesis-abstract' ||
                        Boolean(work.issn)
                      ? 'Periodical'
                      : 'CreativeWork',
                name: work.venue,
                editor: work.editors?.map(author),
                issn: work.issn,
                isbn: work.isbn,
              },
            }),
      },
    ],
  };
}

export function researchTopic(
  topic: (typeof topics)[number],
  summary: string,
  readings: Publication[],
  lang: Lang,
  site: URL,
) {
  const url = new URL(topic.paths[lang], site).href;
  const title = topic.title[lang];
  return {
    '@context': 'https://schema.org',
    '@graph': [
      websiteNode(site),
      breadcrumb(
        [
          { name: ui[lang].nav.home, path: homePath(lang) },
          { name: title, path: topic.paths[lang] },
        ],
        site,
        url,
      ),
      {
        '@type': 'WebPage',
        '@id': url + '#webpage',
        name: title,
        description: summary,
        url,
        inLanguage: hreflangs[lang],
        isPartOf: { '@id': websiteId(site) },
        breadcrumb: { '@id': url + '#breadcrumb' },
        about: { '@id': personId(site) },
        citation: readings.map((work) => new URL(workPath(lang, work.id), site).href),
      },
    ],
  };
}

export function sectionPage(
  kind: 'background' | 'cv' | 'privacy',
  title: string,
  description: string,
  path: string,
  lang: Lang,
  site: URL,
) {
  const url = new URL(path, site).href;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      websiteNode(site),
      breadcrumb(
        [
          { name: ui[lang].nav.home, path: homePath(lang) },
          { name: title, path },
        ],
        site,
        url,
      ),
      {
        '@type': kind === 'background' ? 'AboutPage' : 'WebPage',
        '@id': url + '#webpage',
        url,
        name: title + ' | ' + profile.shortName,
        description,
        inLanguage: hreflangs[lang],
        isPartOf: { '@id': websiteId(site) },
        breadcrumb: { '@id': url + '#breadcrumb' },
        about: { '@id': personId(site) },
      },
    ],
  };
}
