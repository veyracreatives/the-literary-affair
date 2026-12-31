import { getCollection, getEntry, type CollectionEntry } from 'astro:content';

export type Post = CollectionEntry<'posts'>;
export type Settings = CollectionEntry<'settings'>['data'];

const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');

/** Prefix a root-relative path with the base path. External URLs pass through. */
export function url(path: string): string {
  if (/^(https?:|mailto:|#)/.test(path)) return path;
  return `${BASE}${path.startsWith('/') ? path : `/${path}`}`;
}

/** Absolute URL for canonical links, Open Graph and structured data. */
export function absolute(path: string, site: URL | undefined): string {
  if (/^https?:/.test(path)) return path;
  return new URL(url(path), site).href;
}

const pad = (n: number): string => String(n).padStart(2, '0');

/** Keeps the WordPress permalink shape /YYYY/MM/DD/slug/ so old links and rankings survive. */
export function postPath(post: Post): string {
  const d = post.data.date;
  return `/${d.getUTCFullYear()}/${pad(d.getUTCMonth() + 1)}/${pad(d.getUTCDate())}/${post.id}/`;
}

export function postParams(post: Post): { year: string; month: string; day: string; slug: string } {
  const [, year = '', month = '', day = '', slug = ''] = postPath(post).split('/');
  return { year, month, day, slug };
}

export async function getPosts(): Promise<Post[]> {
  const all = await getCollection('posts', ({ data }) => import.meta.env.DEV || !data.draft);
  return all.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
}

export async function getSettings(): Promise<Settings> {
  const entry = await getEntry('settings', 'site');
  if (!entry) throw new Error('src/content/settings/site.json is missing the "site" entry');
  return entry.data;
}

export function formatDate(date: Date): string {
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(date);
}

export function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function readingMinutes(body: string | undefined): number {
  const words = (body ?? '').replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 220));
}

/** Plain-text summary for meta descriptions. */
export function summary(post: Post): string {
  if (post.data.excerpt) return post.data.excerpt;
  const text = (post.body ?? '').replace(/<[^>]+>/g, ' ').replace(/[#*_>`]/g, '').replace(/\s+/g, ' ').trim();
  if (!text) return `${post.data.title}: a ${post.data.category.toLowerCase()} piece by Leha Divakar on The Literary Affair.`;
  return text.length > 200 ? `${text.slice(0, 197).replace(/\s\S*$/, '')}…` : text;
}

export const NOINDEX = import.meta.env.PUBLIC_NOINDEX === 'true';
