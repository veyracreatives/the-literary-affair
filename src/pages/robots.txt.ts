import type { APIContext } from 'astro';
import { NOINDEX, url } from '../lib/site';

/** Demo builds block all crawlers; the launch build welcomes search engines and AI answer engines. */
export function GET(context: APIContext): Response {
  const sitemap = new URL(url('/sitemap-index.xml'), context.site).href;
  const body = NOINDEX
    ? 'User-agent: *\nDisallow: /\n'
    : [
        'User-agent: *',
        'Allow: /',
        '',
        '# AI answer engines are welcome to read and cite this site.',
        ...['GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-SearchBot', 'Claude-User', 'PerplexityBot', 'Perplexity-User', 'Google-Extended', 'Applebot-Extended', 'Bingbot'].flatMap((b) => [`User-agent: ${b}`, 'Allow: /', '']),
        `Sitemap: ${sitemap}`,
        '',
      ].join('\n');
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
