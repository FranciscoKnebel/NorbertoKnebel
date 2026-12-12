import type { Lang } from '../types';
import { profile } from '../data/profile';
import { education, groups, period, bar, dawntechPolicy, reviews } from '../data/trajectory';
import { workById } from './publications';
import { homePath, routes, workPath } from './i18n';

interface Entry {
  title: string;
  titleLang?: Lang;
  detailLang?: Lang;
  detail: string;
  note?: string;
  date?: string;
  href?: string;
}
interface Section {
  heading: string;
  entries: Entry[];
}

const selection = [
  'onu-e-crise-climatica',
  'cidades-resilientes',
  'social-participation',
  'political-economy',
  'titular-de-dados',
];

export function cvData(lang: Lang, site: URL) {
  const pt = lang === 'pt';
  const home = new URL(homePath(lang), site);
  const background = routes.background[lang];
  const pages: Section[][] = [
    [
      {
        heading: pt ? 'Formação e pesquisa' : 'Education and research',
        entries: [
          ...education(lang).map((item) => ({
            title: item.degree + ' · ' + item.institution,
            date: period(item, lang),
            href: item.url,
            detail: item.title,
            detailLang: 'pt' as const,
            note: [item.supervision, item.advisor, item.funding].filter(Boolean).join(' · '),
          })),
          {
            title: pt ? 'Especializações' : 'Postgraduate specialisations',
            href: background + '#specialisations',
            detail: pt
              ? 'Direito Penal e Processo Penal, Direito Ambiental, Direito Tributário, Segurança da Informação, Gestão de Pessoas e Recursos Humanos (MBA) e Recursos Gramaticais para Revisão Textual.'
              : 'Criminal law and procedure, environmental law, tax law, information security, human resources management (MBA) and grammar for copy editing.',
          },
        ],
      },
      {
        heading: pt ? 'Atuação profissional' : 'Professional work',
        entries: [
          {
            title: 'Knebel & Knebel',
            href: profile.firm,
            detail: pt
              ? 'Sócio da empresa de consultoria em TI e desenvolvimento de software.'
              : 'Partner at an IT consulting and software development company.',
          },
          {
            title: 'Dawntech Inc.',
            href: dawntechPolicy,
            detail: pt
              ? 'Encarregado pelo tratamento de dados pessoais.'
              : 'Data protection officer.',
          },
        ],
      },
    ],
    [
      {
        heading: pt ? 'Publicações selecionadas' : 'Selected publications',
        entries: selection.map(workById).map((work) => ({
          title: work.title,
          titleLang: work.lang,
          date: String(work.year),
          href: workPath(lang, work.id),
          detail: work.venue,
          detailLang: 'pt',
          note:
            (pt ? 'Com ' : 'With ') +
            work.authors.filter((a) => a !== profile.name).join(pt ? ' e ' : ' and '),
        })),
      },
      {
        heading: pt ? 'Atividades acadêmicas' : 'Academic service',
        entries: [
          {
            title: pt ? 'Grupos de pesquisa' : 'Research groups',
            href: background + '#groups',
            detailLang: 'pt',
            detail: groups.map((g) => g.name + ' · ' + g.institution).join('. ') + '.',
          },
          {
            title: pt ? 'Pareceres' : 'Peer review',
            href: background + '#reviews',
            detailLang: 'pt',
            detail: reviews.map((r) => r.journal + ' (' + r.year + ')').join(', ') + '.',
          },
        ],
      },
    ],
  ];
  const orcid = profile.profiles.orcid;
  return {
    lang,
    name: profile.name,
    research: pt
      ? 'Pesquiso a participação social no planejamento urbano, a proteção de dados nas cidades inteligentes e o direito à moradia diante de desastres ambientais.'
      : 'I study public participation in urban planning, data protection in smart cities and the right to housing in the face of environmental disasters.',
    email: profile.email,
    role:
      profile.role[lang] +
      ' · ' +
      bar +
      ' · ' +
      (pt ? 'Rio Grande do Sul, Brasil' : 'Rio Grande do Sul, Brazil'),
    label: pt ? 'Currículo' : 'Curriculum vitae',
    description: pt
      ? 'Currículo de Norberto Milton Paiva Knebel, com formação em Direito, atuação profissional, publicações e atividades acadêmicas.'
      : 'Curriculum vitae of Norberto Milton Paiva Knebel, covering his legal education, professional work, selected publications and academic service.',
    home,
    orcid: { href: orcid.href, label: 'ORCID ' + orcid.href.split('/').at(-1) },
    lattes: { href: profile.profiles.lattes.href, label: pt ? 'Currículo Lattes' : 'Lattes CV' },
    catalog: new URL(routes.publications[lang], home),
    url: new URL(routes.cv[lang], home),
    pdf: '/cv/norberto-knebel-' + lang + '.pdf',
    pages,
  };
}
