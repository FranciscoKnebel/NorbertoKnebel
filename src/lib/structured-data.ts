import type { Lang } from '../types';
import { profile } from '../data/profile';
import { ui } from '../data/ui';
import { topics } from '../data/topics';
import { homePath } from './i18n';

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
