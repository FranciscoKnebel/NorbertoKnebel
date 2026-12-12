export const topics = [
  {
    id: 'city',
    title: { pt: 'Direito à cidade', en: 'Right to the city' },
    summary: {
      pt: 'Quem decide o futuro de um bairro? Estudo a participação dos moradores no planejamento urbano e os efeitos da gentrificação.',
      en: 'Who decides the future of a neighbourhood? I study how residents shape urban planning and how gentrification affects them.',
    },
    source: 'https://biblioteca.ibdu.org.br/direitourbanistico/article/view/582',
  },
  {
    id: 'data',
    title: { pt: 'Tecnologia e sociedade', en: 'Technology and society' },
    summary: {
      pt: 'Investigo como plataformas digitais usam dados pessoais para organizar serviços urbanos, do transporte à gestão pública.',
      en: 'I examine how digital platforms use personal data to organise urban services, from transport to public administration.',
    },
    source: 'https://www.portaldeperiodicos.idp.edu.br/direitopublico/article/view/3713',
  },
  {
    id: 'housing',
    title: { pt: 'Moradia e clima', en: 'Housing and climate' },
    summary: {
      pt: 'Analiso como as políticas de habitação e a resposta a desastres afetam o direito à moradia de quem vive em áreas de risco.',
      en: 'I look at how housing policies and disaster response affect the right to housing for people who live in high-risk areas.',
    },
    source: 'https://www.gpmundus.com.br/projetos',
  },
] as const;

export type Topic = (typeof topics)[number]['id'];
