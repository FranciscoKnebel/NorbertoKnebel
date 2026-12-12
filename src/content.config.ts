import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

export const collections = {
  studies: defineCollection({
    loader: glob({ pattern: '{en,pt}/*.md', base: './src/content/studies' }),
    schema: z.object({ summary: z.string().min(1) }),
  }),
};
