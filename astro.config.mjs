import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import sirv from 'sirv';
import { alternateLinks, localePaths, routes } from './src/lib/i18n';

export default defineConfig({
  site: 'https://norberto.knebel.inf.br',
  integrations: [
    {
      name: 'local-pagefind',
      hooks: {
        'astro:server:setup'({ server }) {
          // Let the dev server use the same local search index as the static build.
          server.middlewares.use('/pagefind', sirv('dist/pagefind', { dev: true }));
        },
      },
    },
    sitemap({
      filter: (url) => !Object.values(routes.search).includes(new URL(url).pathname),
      serialize(item) {
        const paths = localePaths(new URL(item.url).pathname);
        item.links = Object.entries(alternateLinks(paths)).map(([lang, path]) => ({
          lang,
          url: new URL(path, item.url).href,
        }));
        return item;
      },
    }),
  ],
  vite: { plugins: [tailwindcss()] },
  i18n: {
    defaultLocale: 'pt',
    locales: ['pt', 'en'],
    routing: { prefixDefaultLocale: false },
  },
});
