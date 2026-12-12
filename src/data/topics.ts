export const topics = [
  {
    id: 'city',
    title: { pt: 'Direito à cidade', en: 'Right to the city' },
    summary: {
      pt: 'Quem decide o futuro de um bairro? Estudo a participação dos moradores no planejamento urbano e os efeitos da gentrificação.',
      en: 'Who decides the future of a neighbourhood? I study how residents shape urban planning and how gentrification affects them.',
    },
    paths: { pt: '/pesquisa/direito-a-cidade/', en: '/en/research/right-to-the-city/' },
    readings: [
      'gentrificacao-do-humaita',
      'cidades-inteligentes-e-participacao',
      'social-participation',
    ],
  },
  {
    id: 'data',
    title: { pt: 'Tecnologia e sociedade', en: 'Technology and society' },
    summary: {
      pt: 'Investigo como plataformas digitais usam dados pessoais para organizar serviços urbanos, do transporte à gestão pública.',
      en: 'I examine how digital platforms use personal data to organise urban services, from transport to public administration.',
    },
    paths: { pt: '/pesquisa/tecnologia-e-sociedade/', en: '/en/research/technology-and-society/' },
    readings: ['plataformas-de-mobilidade', 'titular-de-dados', 'regulacao-by-design'],
  },
  {
    id: 'housing',
    title: { pt: 'Moradia e clima', en: 'Housing and climate' },
    summary: {
      pt: 'Analiso como as políticas de habitação e a resposta a desastres afetam o direito à moradia de quem vive em áreas de risco.',
      en: 'I look at how housing policies and disaster response affect the right to housing for people who live in high-risk areas.',
    },
    paths: { pt: '/pesquisa/moradia-e-clima/', en: '/en/research/housing-and-climate/' },
    readings: ['mercantilizacao-do-solo', 'cidades-resilientes', 'onu-e-crise-climatica'],
  },
] as const;

export type Topic = (typeof topics)[number]['id'];
