# The Literary Affair

The new website for **The Literary Affair**, Leha Divakar's journal of books, poetry, pop culture and life on wheels.

- **Built with:** [Astro](https://astro.build) 7 and strict TypeScript. It outputs plain, fast HTML pages that search engines and AI assistants can read.
- **Editor:** [Pages CMS](https://pagescms.org), which is free.
- **Hosting:** GitHub Pages, deployed by `.github/workflows/deploy.yml`.

## For Leha: adding and editing posts

1. Go to **https://app.pagescms.org** and sign in with your GitHub account. You need an account with access to this repository.
2. Open **the-literary-affair** and choose **Blog posts**.
3. Press **Add an entry**, then fill in:
   - title
   - publish date
   - shelf
   - short summary
   - cover photo
   - cover photo description (for screen readers)
   - the post itself
4. New posts start as **Draft**, which keeps them hidden. When you're ready, untick **Draft** and press **Save**. The site updates about two minutes later.
5. **Site settings** holds your bio, photo, emails, media kit and social links.

**Fixing mistakes**
- Every save is kept in the history.
- If you deleted or changed a post by mistake, open the repository on GitHub, go to **Commits**, find the change and press **Revert**, or ask Veyra to do it. Nothing is ever lost.
- Try not to change the publish date of a published post, because the date is part of the post's web address.

## For developers

```bash
nvm use            # Node 22.24
npm ci
npm run dev        # http://localhost:4321/
npm run check      # TypeScript and Astro checks
npm run build && npm test
```

Posts are Markdown files in `src/content/posts/`. Shelves live in `src/lib/categories.ts`, and site details in `src/content/settings/site.json`.

### Demo vs launch

The build is controlled by three environment variables:

| Variable | Demo (now) | Launch on theliteraryaffair.com |
|---|---|---|
| `SITE` | `https://veyracreatives.github.io` | `https://theliteraryaffair.com` |
| `BASE` | `/the-literary-affair` | `/` |
| `PUBLIC_NOINDEX` | `true` (hidden from Google) | `false` |

While it is a demo, every page carries `noindex` and robots.txt blocks crawlers, so the demo never competes with the live site.

**At launch:**
1. Change the three values in the workflow.
2. Add a `public/CNAME` file containing `theliteraryaffair.com`.
3. Point the domain's DNS at GitHub Pages.
4. Connect the subscribe form to a newsletter service.

Old WordPress addresses such as `/2026/12/05/slug/` and `/category/poetry/` stay the same, so Google rankings carry over. `tests/wordpress-urls.txt` checks all 133 of them.

### SEO and AI readability
- canonical URLs, Open Graph and Twitter tags
- JSON-LD (WebSite, Person, Blog, BlogPosting, BreadcrumbList)
- sitemap, RSS
- `llms.txt`, and robots rules that welcome AI crawlers at launch

### Design rules (checked by `npm test`)
- text sizes 13, 15, 17, 20, 24, 32, 40 and 56 px only
- spacing in steps of 8 px
- one filled button per screen
- a full-bleed hero with ambient light
- reading settings for text size, night mode, high contrast, an easy-read font and reduced motion
