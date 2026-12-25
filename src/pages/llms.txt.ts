import type { APIRoute } from 'astro';
import { profile } from '../data/profile';
import { topics } from '../data/topics';
import { ui } from '../data/ui';
import { routes, workPath } from '../lib/i18n';
import { featured, publications } from '../lib/publications';

export const GET: APIRoute = ({ site }) => {
  const abs = (path: string) => new URL(path, site!).href;

  const lines = [
    `# ${profile.name}`,
    '',
    `> ${ui.pt.meta.description}`,
    `> ${ui.en.meta.description}`,
    '',
    '## Identidade e contato',
    '',
    `- Nome: ${profile.name} (${profile.shortName})`,
    `- Atuação: ${profile.role.pt} / ${profile.role.en} (sócio em Knebel & Knebel: ${profile.firm})`,
    `- E-mail de contato: ${profile.email}`,
    `- Idiomas públicos: pt-BR (${abs(routes.home.pt)}) e en (${abs(routes.home.en)})`,
    '',
    '## Páginas principais (pt-BR)',
    '',
    `- Início: ${abs(routes.home.pt)}`,
    `- Publicações (${publications.length} obras): ${abs(routes.publications.pt)}`,
    `- Trajetória acadêmica e profissional: ${abs(routes.background.pt)}`,
    `- Currículo em HTML: ${abs(routes.cv.pt)}`,
    `- Currículo em PDF (PT): ${abs('/cv/norberto-knebel-pt.pdf')}`,
    `- Privacidade: ${abs(routes.privacy.pt)}`,
    '',
    '## Main pages (English)',
    '',
    `- Home: ${abs(routes.home.en)}`,
    `- Publications (${publications.length} works): ${abs(routes.publications.en)}`,
    `- Background: ${abs(routes.background.en)}`,
    `- CV (HTML): ${abs(routes.cv.en)}`,
    `- CV (PDF, EN): ${abs('/cv/norberto-knebel-en.pdf')}`,
    `- Privacy: ${abs(routes.privacy.en)}`,
    '',
    '## Linhas de pesquisa / Research areas',
    '',
    ...topics.map(
      (topic) =>
        `- ${topic.title.pt} (${abs(topic.paths.pt)}) | ${topic.title.en} (${abs(topic.paths.en)}): ${topic.summary.pt}`,
    ),
    '',
    '## Publicações em destaque / Selected works',
    '',
    ...featured.map(
      (work) =>
        `- ${work.title} (${work.year}) - PT: ${abs(workPath('pt', work.id))} | EN: ${abs(workPath('en', work.id))}`,
    ),
    '',
    '## Dados estruturados e exportações',
    '',
    `- Sitemap XML: ${abs('/sitemap.xml')}`,
    `- Bibliografia completa em BibTeX: ${abs('/publications.bib')}`,
    '',
    '## Perfis oficiais',
    '',
    ...Object.values(profile.profiles).map(({ label, href }) => `- ${label}: ${href}`),
    '',
  ];

  return new Response(lines.join('\n'), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
