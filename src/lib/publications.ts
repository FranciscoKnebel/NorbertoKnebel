import { z } from 'astro/zod';
import articles from '../data/works/articles.json' with { type: 'json' };
import chapters from '../data/works/chapters.json' with { type: 'json' };
import proceedings from '../data/works/proceedings.json' with { type: 'json' };
import theses from '../data/works/theses.json' with { type: 'json' };
import columns from '../data/works/columns.json' with { type: 'json' };
import { profile } from '../data/profile';

const text = z.string().trim().min(1);
const link = z.url({ protocol: /^https$/ });
const names = z.array(text).min(1);
const record = z
  .strictObject({
    id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    type: z.enum([
      'article',
      'conference',
      'chapter',
      'translation',
      'phd',
      'masters',
      'thesis-abstract',
      'column',
    ]),
    title: text,
    shortTitle: z.strictObject({ pt: text.max(46), en: text.max(46) }),
    year: z.int().min(1900),
    date: z.iso.date().optional(),
    lang: z.enum(['pt', 'en']).default('pt'),
    authors: names,
    translators: names.optional(),
    editors: names.optional(),
    venue: text,
    advisor: text.optional(),
    volume: text.optional(),
    issue: text.optional(),
    pages: text.optional(),
    publisher: text.optional(),
    address: text.optional(),
    doi: z
      .string()
      .regex(/^10\.\d{4,9}\/\S+$/)
      .optional(),
    isbn: z
      .string()
      .regex(/^\d{13}$/)
      .optional(),
    issn: z
      .string()
      .regex(/^\d{4}-\d{3}[\dX]$/)
      .optional(),
    format: z.enum(['abstract', 'extended-abstract']).optional(),
    url: link,
    alternate: z.strictObject({ label: text, href: link }).optional(),
    pdf: link.optional(),
    openAlex: z
      .string()
      .regex(/^W[1-9]\d+$/)
      .optional(),
    topics: z.array(z.enum(['city', 'data', 'housing', 'law'])).min(1),
    summary: z.strictObject({ pt: text, en: text }),
  })
  .refine(
    (p) => (p.type === 'translation' ? p.translators : p.authors)?.includes(profile.name),
    'Check contribution credit',
  )
  .refine((p) => !p.date || p.date.startsWith(p.year + '-'), 'Check issue or defence date')
  .refine(
    (p) => !(p.type === 'phd' || p.type === 'masters') || Boolean(p.advisor),
    'Missing thesis advisor',
  );

export type Publication = z.infer<typeof record>;
export type Kind = Publication['type'];
export const publications = z
  .array(record)
  .parse([...articles, ...theses, ...chapters, ...proceedings, ...columns])
  .sort(
    (a, b) =>
      b.year - a.year ||
      (b.date ?? '').localeCompare(a.date ?? '') ||
      a.title.localeCompare(b.title, 'pt'),
  );

const ids = new Map(publications.map((work) => [work.id, work]));
if (ids.size !== publications.length) throw new Error('Duplicate publication ID');
export function workById(id: string) {
  const work = ids.get(id);
  if (!work) throw new Error('Unknown publication ' + id);
  return work;
}
export const featured = ['cidades-resilientes', 'social-participation', 'titular-de-dados'].map(
  workById,
);
export const isThesis = (work: Publication) => work.type === 'masters' || work.type === 'phd';
export const openAlexLink = (id: string) => 'https://openalex.org/' + id;
export const doiLink = (doi: string) => 'https://doi.org/' + doi;
