// Checks the built site in dist/. Run after `npm run build`. Uses Node built-ins only.
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';

const DIST = new URL('../dist/', import.meta.url).pathname;
const BASE = (process.env.BASE ?? '/the-literary-affair').replace(/\/$/, '');
const NOINDEX = process.env.PUBLIC_NOINDEX === 'true';

const walk = (dir) => readdirSync(dir).flatMap((f) => {
  const p = join(dir, f);
  return statSync(p).isDirectory() ? walk(p) : [p];
});
const pages = walk(DIST).filter((f) => f.endsWith('.html'));
const read = (f) => readFileSync(f, 'utf8');

/** Resolve a site URL path (with base) to a file in dist. */
function exists(urlPath) {
  const clean = decodeURI(urlPath.split('#')[0].split('?')[0]);
  if (!clean.startsWith(BASE + '/') && clean !== BASE) return false; // a root path that skips the base would 404 on GitHub Pages
  const rel = clean.slice(BASE.length) || '/';
  const target = join(DIST, rel);
  return rel.endsWith('/') ? existsSync(join(target, 'index.html')) : existsSync(target);
}

test('the site has the expected pages', () => {
  assert.ok(pages.length >= 140, `only ${pages.length} pages`);
  for (const p of ['index.html', 'journal/index.html', 'about/index.html', 'wheeling-together/index.html', '404.html', 'rss.xml', 'sitemap-index.xml', 'robots.txt', 'llms.txt']) {
    assert.ok(existsSync(join(DIST, p)), `missing ${p}`);
  }
});

test('every old WordPress address still opens the same post', () => {
  const urls = read(new URL('./wordpress-urls.txt', import.meta.url).pathname).split('\n').filter(Boolean);
  const missing = urls.filter((u) => !existsSync(join(DIST, u, 'index.html')));
  assert.deepEqual(missing, []);
});

test('every page has the SEO basics and valid structured data', () => {
  for (const f of pages) {
    const h = read(f);
    assert.match(h, /<html lang="en-IN">/, f);
    assert.match(h, /<title>[^<]{5,}<\/title>/, `${f}: title`);
    assert.match(h, /<meta name="description" content="[^"]{20,}"/, `${f}: description`);
    assert.match(h, /<link rel="canonical" href="https?:\/\/[^"]+"/, `${f}: canonical`);
    assert.match(h, /<meta property="og:image" content="https?:\/\/[^"]+"/, `${f}: og:image`);
    assert.equal((h.match(/<h1[\s>]/g) ?? []).length, 1, `${f}: exactly one h1`);
    const ld = h.match(/<script type="application\/ld\+json">(.*?)<\/script>/s);
    assert.ok(ld, `${f}: JSON-LD`);
    assert.doesNotThrow(() => JSON.parse(ld[1]), `${f}: JSON-LD parses`);
    if (NOINDEX) assert.match(h, /<meta name="robots" content="noindex, nofollow"/, `${f}: demo must be noindex`);
    else assert.doesNotMatch(h, /noindex/, `${f}: launch build must be indexable`);
  }
});

test('posts are marked up as BlogPosting with an author', () => {
  const post = read(join(DIST, '2026/12/05/disability-the-things-we-dont-want-to-overcome/index.html'));
  const ld = JSON.parse(post.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1]);
  const bp = ld['@graph'].find((n) => n['@type'] === 'BlogPosting');
  assert.ok(bp?.headline && bp.datePublished && bp.author);
  assert.ok(ld['@graph'].some((n) => n['@type'] === 'BreadcrumbList'));
});

test('no broken internal links or images', () => {
  const broken = new Set();
  for (const f of pages) {
    for (const [, attr, value] of read(f).matchAll(/\s(href|src)="([^"]+)"/g)) {
      if (/^(https?:|mailto:|tel:|data:|#)/.test(value)) continue;
      if (!exists(value)) broken.add(`${f.replace(DIST, '')} -> ${attr}=${value}`);
    }
  }
  assert.deepEqual([...broken].slice(0, 20), []);
});

test('every image has an alt attribute', () => {
  const missing = [];
  for (const f of pages) for (const [tag] of read(f).matchAll(/<img\b[^>]*>/g)) if (!/\salt(=|[\s>/])/.test(tag)) missing.push(`${f.replace(DIST, '')}: ${tag.slice(0, 80)}`);
  assert.deepEqual(missing.slice(0, 10), []);
});

test('robots.txt and llms.txt match the build mode', () => {
  const robots = read(join(DIST, 'robots.txt'));
  if (NOINDEX) assert.match(robots, /Disallow: \//);
  else assert.match(robots, /GPTBot[\s\S]*Allow: \//);
  const llms = read(join(DIST, 'llms.txt'));
  assert.match(llms, /^# The Literary Affair/);
  assert.ok(llms.split('\n').filter((l) => l.startsWith('- [')).length > 130);
});

test('CSS uses only the agreed type scale and 8-point spacing', () => {
  const css = read(new URL('../src/styles/global.css', import.meta.url).pathname);
  const sizes = [...css.matchAll(/font(?:-size)?:[^;]*?(\d*\.?\d+)rem/g)].map((m) => Number(m[1]) * 16);
  const allowed = new Set([13, 15, 16, 17, 20, 24, 32, 40, 56]);
  const off = sizes.filter((px) => !allowed.has(Math.round(px)));
  assert.deepEqual(off, [], `font sizes off the scale: ${off.join(', ')}`);
  const tokens = [...css.matchAll(/--s(\d+): (\d*\.?\d+)rem/g)].map((m) => Number(m[2]) * 16);
  assert.ok(tokens.every((px) => px % 8 === 0), `spacing tokens: ${tokens.join(', ')}`);
});
