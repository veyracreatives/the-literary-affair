import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { getPosts, getSettings, postPath, summary, url } from '../lib/site';

export async function GET(context: APIContext): Promise<Response> {
  const s = await getSettings();
  const posts = await getPosts();
  return rss({
    title: s.name,
    description: `${s.tagline} ${s.description}`,
    site: new URL(url('/'), context.site).href,
    items: posts.map((p) => ({
      title: p.data.title,
      pubDate: p.data.date,
      description: summary(p),
      link: url(postPath(p)),
      categories: [p.data.category],
    })),
    customData: '<language>en-in</language>',
  });
}
