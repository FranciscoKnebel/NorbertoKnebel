import type { Lang } from '../types';
import { workById } from '../lib/publications';
import { workPath } from '../lib/i18n';
import { profile } from './profile';

export const bar = 'OAB/RS 100.020';
export const dawntechPolicy = 'https://dawntech.dev/politica-de-privacidade.pdf#page=19';
export const groups = [
  {
    name: 'Direitos Humanos, Governança e Democracia (Mundus)',
    institution: 'Unijuí',
    href: 'https://www.gpmundus.com.br/discentes',
    description: {
      pt: 'Integrei o grupo como bolsista de pós-doutorado. O projeto investigou a proteção do direito à moradia diante de desastres ambientais no Rio Grande do Sul e em Santa Catarina.',
      en: 'As a postdoctoral fellow, I worked on a project studying the right to housing in the face of environmental disasters in Rio Grande do Sul and Santa Catarina.',
    },
  },
  {
    name: 'Teorias Sociais do Direito (TSD)',
    institution: 'Universidade La Salle',
    href: 'https://biblioteca.ibdu.org.br/direitourbanistico/article/view/582',
    description: {
      pt: 'Participei do grupo em Canoas durante o mestrado, quando investiguei a relação entre a sociologia urbana e a criminologia crítica.',
      en: 'I was a member of this group in Canoas during my master’s degree, when I explored links between urban sociology and critical criminology.',
    },
  },
];
export const reviews = [
  {
    year: 2025,
    journal: 'Revista Direitos Humanos e Democracia',
    href: 'https://revistas.unijui.edu.br/direitoshumanosedemocracia/en/about/editorialMasthead',
  },
  {
    year: 2023,
    journal: 'Revista Opinião Jurídica',
    href: 'https://unichristus.emnuvens.com.br/opiniaojuridica/article/download/5172/1866/19809#page=5',
  },
  {
    year: 2019,
    journal: 'Revista Eletrônica Direito e Sociedade (REDES)',
    href: profile.profiles.lattes.href,
  },
];
export function period({ start, end }: { start: number; end?: number }, lang: Lang) {
  return end ? start + (lang === 'pt' ? ' a ' : ' to ') + end : String(start);
}
export const thesisDegrees = {
  phd: { pt: 'Doutorado em Direito', en: 'PhD in Law' },
  masters: { pt: 'Mestrado em Direito', en: 'Master’s degree in Law' },
};

export function education(lang: Lang) {
  const pt = lang === 'pt';
  const phd = workById('cidades-inteligentes-e-participacao');
  const masters = workById('gentrificacao-do-humaita');
  return [
    {
      start: 2023,
      end: 2024,
      degree: pt ? 'Pós-doutorado em Direito' : 'Postdoctoral fellowship in Law',
      institution: 'Unijuí',
      title:
        'Direito à moradia, neoliberalismo e vulnerabilidade: a violação de direitos humanos e as consequências ambientais',
      advisor: 'Gilmar Antonio Bedin',
      funding: 'CAPES/PDPG',
      url: 'https://www.gpmundus.com.br/projetos',
      link: pt ? 'Projeto de pesquisa' : 'Research project',
      supervision: pt ? 'Supervisão' : 'Supervisor',
    },
    {
      start: 2019,
      end: phd.year,
      degree: thesisDegrees.phd[lang],
      institution: 'Unijuí',
      title: phd.title,
      advisor: phd.advisor,
      funding: 'CAPES/PROSUP',
      url: workPath(lang, phd.id),
      link: pt ? 'Consultar tese' : 'View doctoral thesis',
      supervision: pt ? 'Orientação' : 'Supervisor',
      note: pt
        ? 'Primeira defesa do Doutorado em Direitos Humanos, na linha Democracia, Direitos Humanos e Desenvolvimento.'
        : 'First thesis defended in the Human Rights doctoral programme, in the Democracy, Human Rights and Development research area.',
      source: phd.url,
    },
    {
      start: 2016,
      end: masters.year,
      degree: thesisDegrees.masters[lang],
      institution: 'Universidade La Salle',
      title: masters.title,
      advisor: masters.advisor,
      funding: 'CAPES/PROSUP',
      url: workPath(lang, masters.id),
      link: pt ? 'Consultar dissertação' : 'View master’s thesis',
      supervision: pt ? 'Orientação' : 'Supervisor',
    },
    {
      start: 2011,
      end: 2015,
      degree: pt ? 'Graduação em Direito' : 'Bachelor’s degree in Law',
      institution: 'FADERGS',
      title:
        'Tratamento jurídico à propriedade privada e o direito à moradia no Movimento dos Trabalhadores Sem-Teto',
      advisor: 'Geraldo Cordeiro Jobim',
      url: profile.profiles.lattes.href,
      link: pt ? 'Currículo Lattes' : 'Lattes CV',
      supervision: pt ? 'Orientação' : 'Supervisor',
    },
  ];
}
