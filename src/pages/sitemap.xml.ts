import type { APIRoute } from 'astro';
import { topics } from '../data/topics';
import { alternateLinks, routes, workPath } from '../lib/i18n';
import { publications } from '../lib/publications';
import type { Localized } from '../types';

function escapeXml(value: string) {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export const GET: APIRoute = ({ site }) => {
  const origin = site!;
  const pairs: Localized[] = [
    routes.home,
    routes.publications,
    routes.background,
    routes.cv,
    routes.privacy,
    ...topics.map(({ paths }) => paths),
    ...publications.map(({ id }) => ({ pt: workPath('pt', id), en: workPath('en', id) })),
  ];

  const entries = pairs
    .flatMap((pair) => {
      const alternates = Object.entries(alternateLinks(pair))
        .map(
          ([lang, path]) =>
            `<xhtml:link rel="alternate" hreflang="${lang}" href="${escapeXml(new URL(path, origin).href)}"/>`,
        )
        .join('');
      return [pair.pt, pair.en].map((path) => ({
        href: new URL(path, origin).href,
        alternates,
      }));
    })
    .sort((a, b) => a.href.localeCompare(b.href));

  const body = `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">${entries
    .map(({ href, alternates }) => `<url><loc>${escapeXml(href)}</loc>${alternates}</url>`)
    .join('')}</urlset>`;

  return new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
