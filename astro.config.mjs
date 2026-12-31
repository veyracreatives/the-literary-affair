// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { rehypeBase } from './src/lib/rehype-base.mjs';

// SITE and BASE come from the environment so the same code serves the demo
// (GitHub Pages under /the-literary-affair) and the launch on theliteraryaffair.com (base "/").
const site = process.env.SITE ?? 'https://veyracreatives.github.io';
const base = process.env.BASE ?? '/the-literary-affair';

export default defineConfig({
  site,
  base,
  trailingSlash: 'always',
  build: { format: 'directory' },
  integrations: [sitemap({ filter: (page) => !page.includes('/404') })],
  markdown: { rehypePlugins: [[rehypeBase, { base }]] },
});
