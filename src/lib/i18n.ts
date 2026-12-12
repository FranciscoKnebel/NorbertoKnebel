import type { Lang, Localized } from '../types';

export const routes = {
  home: { pt: '/', en: '/en/' },
  privacy: { pt: '/privacidade/', en: '/en/privacy/' },
} satisfies Record<string, Localized>;

export const homePath = (lang: Lang) => routes.home[lang];

export function localePaths(pathname: string): Localized {
  const path = pathname.replace(/\/?$/, '/');
  const match = Object.values(routes).find(({ pt, en }) => path === pt || path === en);
  if (!match) throw new Error('Missing translation for ' + pathname);
  return match;
}
