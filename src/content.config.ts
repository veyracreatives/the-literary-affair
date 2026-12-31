import { defineCollection } from 'astro:content';
import { glob, file } from 'astro/loaders';
import { z } from 'astro/zod';
import { CATEGORY_NAMES } from './lib/categories';

const posts = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/posts' }),
  schema: z.object({
    title: z.string().min(1),
    date: z.coerce.date(),
    category: z.enum(CATEGORY_NAMES),
    excerpt: z.string().default(''),
    image: z.string().optional(),
    imageAlt: z.string().default(''),
    draft: z.boolean().default(false),
  }),
});

const settings = defineCollection({
  loader: file('./src/content/settings/site.json'),
  schema: z.object({
    name: z.string(),
    tagline: z.string(),
    description: z.string(),
    author: z.string(),
    authorBio: z.string(),
    photo: z.string(),
    photoAlt: z.string(),
    workEmail: z.string(),
    blogchatterEmail: z.string(),
    mediaKit: z.string(),
    subscribers: z.number(),
    totalReads: z.string(),
    yearsExperience: z.string(),
    instagram: z.string(),
    x: z.string(),
    facebook: z.string(),
    linkedin: z.string(),
    wheelingTogetherInstagram: z.string(),
    ajayInstagram: z.string(),
  }),
});

export const collections = { posts, settings };
