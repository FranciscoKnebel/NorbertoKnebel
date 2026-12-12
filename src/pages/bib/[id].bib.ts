import type { APIRoute } from 'astro';
import { publications } from '../../lib/publications';
import { bibEntry } from '../../lib/bibliography';

export function getStaticPaths() {
  return publications.map((work) => ({
    params: { id: work.id },
    props: { entry: bibEntry(work) },
  }));
}
export const GET: APIRoute = ({ props }) =>
  new Response(props.entry + '\n', {
    headers: { 'Content-Type': 'application/x-bibtex; charset=utf-8' },
  });
