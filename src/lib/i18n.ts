import { topics } from '../data/topics';
import type { Lang, Localized } from '../types';

export const hreflangs: Record<Lang, string> = {
  pt: 'pt-BR',
  en: 'en',
};

export const routes = {
  home: { pt: '/', en: '/en/' },
  search: { pt: '/busca/', en: '/en/search/' },
  cv: { pt: '/cv/', en: '/en/cv/' },
  background: { pt: '/trajetoria/', en: '/en/background/' },
  privacy: { pt: '/privacidade/', en: '/en/privacy/' },
  publications: { pt: '/publicacoes/', en: '/en/publications/' },
} satisfies Record<string, Localized>;

export const homePath = (lang: Lang) => routes.home[lang];
export const workPath = (lang: Lang, id: string) => routes.publications[lang] + id + '/';

export function alternateLinks(paths: Localized): Record<string, string> {
  return {
    [hreflangs.pt]: paths.pt,
    [hreflangs.en]: paths.en,
    'x-default': paths.pt,
  };
}

export function localePaths(pathname: string): Localized {
  const path = pathname.replace(/\/?$/, '/');
  const match = [...Object.values(routes), ...topics.map(({ paths }) => paths)].find(
    ({ pt, en }) => path === pt || path === en,
  );
  if (match) return match;
  for (const base of Object.values(routes.publications)) {
    if (path.startsWith(base)) {
      const id = path.slice(base.length, -1);
      if (/^[a-z0-9-]+$/.test(id)) return { pt: workPath('pt', id), en: workPath('en', id) };
    }
  }
  throw new Error('Missing translation for ' + pathname);
}
