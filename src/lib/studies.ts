import { getCollection } from 'astro:content';
import { topics } from '../data/topics';
import type { Lang } from '../types';

export async function studyPaths(lang: Lang) {
  const entries = await getCollection('studies');
  const records = new Map(entries.map((entry) => [entry.id, entry]));
  if (entries.length !== topics.length * 2) throw new Error('Check topic translations');
  return topics.map((topic) => {
    const entry = records.get(lang + '/' + topic.id);
    if (!entry) throw new Error('Missing ' + lang + ' study for ' + topic.id);
    const slug = topic.paths[lang].split('/').at(-2)!;
    return { params: { slug }, props: { entry, topic } };
  });
}
