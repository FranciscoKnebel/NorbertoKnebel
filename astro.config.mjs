import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import { localePaths } from './src/lib/i18n';

export default defineConfig({
  site: 'https://norberto.knebel.inf.br',
  integrations: [
    sitemap({
      serialize(item) {
        const paths = localePaths(new URL(item.url).pathname);
        item.links = Object.entries(paths).map(([lang, path]) => ({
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
