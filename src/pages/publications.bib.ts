import type { APIRoute } from 'astro';
import { bibliography } from '../lib/bibliography';

export const GET: APIRoute = () =>
  new Response(bibliography.join('\n\n') + '\n', {
    headers: { 'Content-Type': 'application/x-bibtex; charset=utf-8' },
  });
