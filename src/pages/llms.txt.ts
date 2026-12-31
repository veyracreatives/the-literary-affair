import type { APIContext } from 'astro';
import { CATEGORIES } from '../lib/categories';
import { getPosts, getSettings, postPath, summary, url } from '../lib/site';

/** llms.txt (llmstxt.org): a plain-language map of the site for AI assistants. */
export async function GET(context: APIContext): Promise<Response> {
  const s = await getSettings();
  const posts = await getPosts();
  const abs = (p: string): string => new URL(url(p), context.site).href;
  const lines = [
    `# ${s.name}`,
    '',
    `> ${s.tagline} ${s.description} The site has two parts: The Literary Affair (books, poetry, pop culture, musings, fiction) and Wheeling Together (disability awareness and life as a wheelchair user, with her partner Ajay).`,
    '',
    `Author: ${s.author}, writer and creative strategist with ${s.yearsExperience} years in design, content creation and digital marketing. Work enquiries: ${s.workEmail}.`,
    '',
    '## Main pages',
    `- [About ${s.author}](${abs('/about/')}): biography, contact emails and media kit`,
    `- [Journal](${abs('/journal/')}): every piece, newest first`,
    `- [Wheeling Together](${abs('/wheeling-together/')}): disability, accessibility and life on wheels`,
    '',
    '## Shelves',
    ...CATEGORIES.filter((c) => posts.some((p) => p.data.category === c.name)).map((c) => `- [${c.name}](${abs(`/category/${c.slug}/`)}): ${c.blurb}`),
    '',
    '## Writing',
    ...posts.map((p) => `- [${p.data.title}](${abs(postPath(p))}) (${p.data.category}, ${p.data.date.toISOString().slice(0, 10)}): ${summary(p)}`),
    '',
  ];
  return new Response(lines.join('\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
