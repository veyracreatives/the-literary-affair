#!/usr/bin/env python3
"""Build the redesigned The Literary Affair demo site from WordPress API JSON.
Usage: python3 -I build.py <src_dir_with_posts2.json_posts3.json> <out_dir>
"""
import json, re, html, sys, os, shutil, math
from html.parser import HTMLParser
from datetime import datetime

SRC, OUT = sys.argv[1], sys.argv[2]
ASSETS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "assets")

posts = []
for f in ("posts2.json", "posts3.json"):
    posts += json.load(open(os.path.join(SRC, f), encoding="utf8"))["posts"]
posts.sort(key=lambda p: p["date"], reverse=True)

CATS = [  # (name, slug, side, blurb)
    ("Poetry", "poetry", "tla", "Short verse on memory, love, loss and the quiet in between."),
    ("Musings", "musings", "tla", "Essays and reflections on creativity, culture and everyday life."),
    ("Books", "books", "tla", "Reading lists, reviews and why stories still matter."),
    ("Fiction", "fiction", "tla", "Flash fiction and small stories."),
    ("Pop Culture", "pop-culture", "tla", "Films, shows and the stories they tell about us."),
    ("Blogging", "blogging", "tla", "Notes on writing online and the communities around it."),
    ("Awareness & Advocacy", "awareness-advocacy", "wt", "Myths, facts and honest conversations about disability."),
    ("Life on Wheels", "life-on-wheels", "wt", "Everyday life as a wheelchair user, with Ajay."),
    ("Travel & Accessibility", "travel-accessibility", "wt", "Where we go, and how accessible it really is."),
]
CAT_BY_NAME = {c[0]: c for c in CATS}

def cat_of(p):
    names = [html.unescape(k) for k in p["categories"].keys()]
    for n in names:
        if n in CAT_BY_NAME:
            return CAT_BY_NAME[n]
    return CATS[1]

SLUGS = {p["slug"] for p in posts}

# ---------- sanitiser ----------
ALLOWED = {"p", "h2", "h3", "h4", "strong", "b", "em", "i", "a", "ul", "ol", "li", "blockquote", "cite",
           "figure", "figcaption", "img", "br", "hr", "pre", "sub", "sup", "span", "iframe"}
DROP_WITH_CONTENT = {"script", "style", "svg", "noscript", "form", "button"}
VOID = {"img", "br", "hr"}

def rewrite_href(h):
    m = re.match(r"https?://(?:www\.)?theliteraryaffair\.com/\d{4}/\d{2}/\d{2}/([^/?#]+)/?", h)
    if m and m.group(1) in SLUGS:
        return m.group(1) + ".html"
    return h

class San(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=False)
        self.out, self.skip, self.stack = [], 0, []
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if self.skip or tag in DROP_WITH_CONTENT:
            if tag not in VOID: self.skip += 1
            return
        cls = a.get("class", "") or ""
        if tag == "div" or tag not in ALLOWED:
            if "screen-reader-text" in cls or "wp-block-coblocks-click-to-tweet__twitter-btn" in cls:
                if tag not in VOID: self.skip += 1
            return
        if "screen-reader-text" in cls:
            self.skip += 1; return
        keep = []
        if tag == "a":
            h = a.get("href", "")
            if h:
                nh = rewrite_href(h)
                keep.append(("href", nh))
                if nh.startswith("http"): keep += [("target", "_blank"), ("rel", "noopener")]
        elif tag == "img":
            src = a.get("src", "")
            if not src: return
            keep += [("src", src), ("alt", a.get("alt", "")), ("loading", "lazy"), ("decoding", "async")]
            if a.get("srcset"): keep += [("srcset", a["srcset"]), ("sizes", "(max-width: 760px) 100vw, 720px")]
        elif tag == "iframe":
            src = a.get("src", "")
            if not re.match(r"https://(www\.youtube\.com|w\.soundcloud\.com)/", src):
                self.skip += 1; return
            keep += [("src", src), ("loading", "lazy"), ("allowfullscreen", ""), ("title", "Embedded media")]
            self.out.append('<div class="embed">'); self.stack.append("embedwrap")
        elif tag == "blockquote":
            if "pullquote" in cls: keep.append(("class", "pull"))
        elif tag == "figure":
            if "gallery" in cls: keep.append(("class", "gallery"))
        self.out.append("<%s%s>" % (tag, "".join(' %s="%s"' % (k, html.escape(v, quote=True)) if v != "" else " " + k for k, v in keep)))
    def handle_startendtag(self, tag, attrs):
        if self.skip or tag in DROP_WITH_CONTENT: return
        self.handle_starttag(tag, attrs)
        if tag not in VOID: self.handle_endtag(tag)
    def handle_endtag(self, tag):
        if self.skip:
            if tag not in VOID: self.skip -= 1
            return
        if tag == "div" or tag not in ALLOWED or tag in VOID: return
        self.out.append("</%s>" % tag)
        if tag == "iframe" and self.stack and self.stack[-1] == "embedwrap":
            self.stack.pop(); self.out.append("</div>")
    def handle_data(self, d):
        if not self.skip: self.out.append(d)
    def handle_entityref(self, n):
        if not self.skip: self.out.append("&%s;" % n)
    def handle_charref(self, n):
        if not self.skip: self.out.append("&#%s;" % n)

def sanitize(c):
    s = San(); s.feed(c); s.close()
    out = "".join(s.out)
    out = re.sub(r"<p>\s*(&nbsp;|\s)*</p>", "", out)
    out = re.sub(r"<span>(.*?)</span>", r"\1", out, flags=re.S)
    out = re.sub(r"\n{3,}", "\n\n", out)
    return out.strip()

def text_of(h):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", h))).strip()

def esc(s): return html.escape(s, quote=True)

def img(url, w):
    if not url: return ""
    url = url.split("?")[0]
    return "%s?w=%d" % (url, w)

def fmt_date(d):
    return datetime.fromisoformat(d[:19]).strftime("%-d %B %Y")

items = []
for p in posts:
    c = cat_of(p)
    body = sanitize(p["content"])
    words = len(text_of(body).split())
    ex = text_of(p["excerpt"]).replace("Read More", "").strip()
    if len(ex) > 220: ex = ex[:217].rsplit(" ", 1)[0] + "…"
    items.append(dict(slug=p["slug"], title=html.unescape(p["title"]), date=p["date"][:10],
                      dateh=fmt_date(p["date"]), cat=c[0], catslug=c[1], side=c[2],
                      img=p["featured_image"], ex=ex, body=body,
                      mins=max(1, math.ceil(words / 220)), words=words))

counts = {}
for it in items: counts[it["cat"]] = counts.get(it["cat"], 0) + 1

# ---------- shared chrome ----------
FONTS = ('<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>'
         '<link href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,300..700;1,9..144,300..600&family=Newsreader:ital,opsz,wght@0,6..72,300..600;1,6..72,300..500&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">')

def head(title, desc, root, og_img=""):
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{esc(title)}</title>
<meta name="description" content="{esc(desc)}">
<meta property="og:title" content="{esc(title)}">
<meta property="og:description" content="{esc(desc)}">
{'<meta property="og:image" content="%s">' % esc(og_img) if og_img else ''}
<meta name="theme-color" content="#f4eee4">
<link rel="icon" href="{root}assets/favicon.svg" type="image/svg+xml">
{FONTS}
<link rel="stylesheet" href="{root}assets/style.css">
<script>try{{var s=JSON.parse(localStorage.getItem('tla-prefs')||'{{}}');var d=document.documentElement;if(s.size)d.dataset.size=s.size;if(s.theme)d.dataset.theme=s.theme;if(s.motion)d.dataset.motion=s.motion;if(s.font)d.dataset.font=s.font;}}catch(e){{}}</script>
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
"""

def header(root, active=""):
    def nav(href, label, key):
        cur = ' aria-current="page"' if key == active else ""
        return f'<a href="{root}{href}"{cur}>{label}</a>'
    return f"""<header class="site-head">
  <div class="wrap head-row">
    <a class="brand" href="{root}index.html" aria-label="The Literary Affair, home">
      <span class="brand-mark" aria-hidden="true">TLA</span>
      <span class="brand-name">The Literary <em>Affair</em></span>
    </a>
    <nav class="main-nav" aria-label="Main">
      {nav('journal.html', 'Journal', 'journal')}
      {nav('journal.html#poetry', 'Poetry', 'poetry')}
      {nav('wheeling-together.html', 'Wheeling Together', 'wt')}
      {nav('about.html', 'About', 'about')}
    </nav>
    <div class="head-tools">
      <a class="icon-btn" href="{root}journal.html#search" aria-label="Search the journal"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg></a>
      <button class="icon-btn a11y-open" aria-haspopup="dialog" aria-controls="a11y" aria-label="Reading settings"><span aria-hidden="true" class="aa">Aa</span></button>
      <button class="icon-btn menu-open" aria-controls="drawer" aria-expanded="false" aria-label="Open menu"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h10"/></svg></button>
    </div>
  </div>
  <div class="drawer" id="drawer" hidden>
    <nav aria-label="Mobile">
      <a href="{root}index.html">Home</a>
      <a href="{root}journal.html">Journal</a>
      <a href="{root}journal.html#poetry">Poetry</a>
      <a href="{root}journal.html#books">Books</a>
      <a href="{root}journal.html#musings">Musings</a>
      <a href="{root}wheeling-together.html">Wheeling Together</a>
      <a href="{root}about.html">About Leha</a>
    </nav>
  </div>
</header>
<div class="a11y" id="a11y" role="dialog" aria-modal="false" aria-labelledby="a11y-t" hidden>
  <div class="a11y-card">
    <div class="a11y-top"><h2 id="a11y-t">Reading settings</h2><button class="icon-btn a11y-close" aria-label="Close reading settings"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>
    <p class="a11y-note">Make the page easier to read. Your choice is remembered on this device.</p>
    <fieldset><legend>Text size</legend><div class="seg" data-pref="size">
      <button data-v="">A</button><button data-v="l">A+</button><button data-v="xl">A++</button></div></fieldset>
    <fieldset><legend>Colours</legend><div class="seg" data-pref="theme">
      <button data-v="">Paper</button><button data-v="dark">Night</button><button data-v="contrast">High contrast</button></div></fieldset>
    <fieldset><legend>Typeface</legend><div class="seg" data-pref="font">
      <button data-v="">Serif</button><button data-v="sans">Easy-read sans</button></div></fieldset>
    <fieldset><legend>Motion</legend><div class="seg" data-pref="motion">
      <button data-v="">On</button><button data-v="off">Reduced</button></div></fieldset>
  </div>
</div>
"""

def footer(root):
    return f"""<footer class="site-foot">
  <div class="wrap foot-grid">
    <div>
      <p class="foot-brand">The Literary <em>Affair</em></p>
      <p class="foot-line">Books, poetry, pop culture and life on wheels. Written by Leha Divakar since 2017.</p>
    </div>
    <nav aria-label="Footer: read">
      <h2>Read</h2>
      <a href="{root}journal.html#poetry">Poetry</a><a href="{root}journal.html#musings">Musings</a><a href="{root}journal.html#books">Books</a><a href="{root}journal.html#fiction">Fiction</a><a href="{root}journal.html#pop-culture">Pop Culture</a>
    </nav>
    <nav aria-label="Footer: Wheeling Together">
      <h2>Wheeling Together</h2>
      <a href="{root}journal.html#awareness-advocacy">Awareness &amp; Advocacy</a><a href="{root}journal.html#life-on-wheels">Life on Wheels</a><a href="https://www.instagram.com/wheelingtogether/" target="_blank" rel="noopener">@wheelingtogether</a>
    </nav>
    <nav aria-label="Footer: follow">
      <h2>Follow</h2>
      <a href="https://www.instagram.com/literaryleha/" target="_blank" rel="noopener">Instagram</a><a href="https://twitter.com/literaryleha" target="_blank" rel="noopener">X</a><a href="https://www.facebook.com/literaryleha/" target="_blank" rel="noopener">Facebook</a><a href="https://www.linkedin.com/in/leha-divakar-760a1a166/" target="_blank" rel="noopener">LinkedIn</a>
    </nav>
  </div>
  <div class="wrap foot-base"><span>© {datetime.now().year} Leha Divakar</span><span>Design preview</span></div>
</footer>
<div class="progress" aria-hidden="true"><span></span></div>
<script src="{root}assets/site.js" defer></script>
</body>
</html>
"""

def card(it, root, size="m", eager=False):
    pic = (f'<div class="card-img"><img src="{img(it["img"], 900 if size=="l" else 640)}" alt="" loading="{"eager" if eager else "lazy"}" decoding="async"></div>'
           if it["img"] else f'<div class="card-img type-only {it["side"]}"><span>{esc(it["title"])}</span></div>')
    return f"""<article class="card card-{size} reveal">
  <a href="{root}p/{it['slug']}.html" class="card-link">
    {pic}
    <div class="card-body">
      <p class="kicker {it['side']}">{esc(it['cat'])}</p>
      <h3 class="card-title">{esc(it['title'])}</h3>
      {'<p class="card-ex">%s</p>' % esc(it['ex']) if size != 's' else ''}
      <p class="meta"><time datetime="{it['date']}">{it['dateh']}</time> · {it['mins']} min read</p>
    </div>
  </a>
</article>"""

def write(path, s):
    full = os.path.join(OUT, path)
    os.makedirs(os.path.dirname(full), exist_ok=True)
    open(full, "w", encoding="utf8").write(s)

# ---------- build ----------
if os.path.exists(OUT): shutil.rmtree(OUT)
os.makedirs(OUT)
shutil.copytree(ASSETS, os.path.join(OUT, "assets"))
open(os.path.join(OUT, ".nojekyll"), "w").close()

R = ""
lead, rest = items[0], items[1:]
latest4 = rest[:4]
poem = next(i for i in items if i["slug"].startswith("its-in-the-details"))
poem_lines = [l.strip() for l in re.split(r"(?<=[.])\s+", text_of(poem["body"]))][:4]
wt_items = [i for i in items if i["side"] == "wt"]
archive_picks = [i for i in items if i["img"] and i["date"] < "2024-01-01"]
archive_picks = [archive_picks[k] for k in (2, 9, 17, 25, 33, 41) if k < len(archive_picks)]

cat_tiles = "".join(
    f'<a class="cat-tile reveal {c[2]}" href="journal.html#{c[1]}"><span class="cat-n">{counts.get(c[0],0):02d}</span><span class="cat-name">{esc(c[0])}</span><span class="cat-blurb">{esc(c[3])}</span></a>'
    for c in CATS if c[2] == "tla" and counts.get(c[0]))

home = head("The Literary Affair · Leha Divakar", "Books, poetry, pop culture and life on wheels. The creative journal of writer and strategist Leha Divakar.", R, img(lead["img"], 1200)) + header(R, "home") + f"""
<main id="main">
  <section class="hero wrap">
    <div class="hero-copy">
      <p class="eyebrow">A creative journal by Leha Divakar</p>
      <h1 class="hero-title">Stories about <em>books</em>, <em>art</em>, the films we feel, and life on <em>wheels</em>.</h1>
      <p class="hero-sub">Poetry, essays and honest conversations since 2017. {len(items)} pieces and counting.</p>
      <div class="hero-cta"><a class="btn" href="p/{lead['slug']}.html">Read the latest</a><a class="btn ghost" href="journal.html">Browse the journal</a></div>
    </div>
    <a class="hero-feature" href="p/{lead['slug']}.html">
      <figure><img src="{img(lead['img'], 1100)}" alt="" fetchpriority="high"><figcaption><span class="kicker light">Latest · {esc(lead['cat'])}</span><span class="hf-title">{esc(lead['title'])}</span><span class="hf-meta">{lead['dateh']} · {lead['mins']} min read</span></figcaption></figure>
    </a>
  </section>

  <div class="marquee" aria-hidden="true"><div class="marquee-track">{"".join('<span>%s</span><i>✦</i>' % esc(c[0]) for c in CATS if counts.get(c[0]))*2}</div></div>

  <section class="wrap section">
    <div class="sec-head"><h2 class="sec-title">New on the journal</h2><a class="more" href="journal.html">All {len(items)} pieces →</a></div>
    <div class="grid-latest">
      {card(latest4[0], R, 'l', True)}
      <div class="stack">{''.join(card(i, R, 's') for i in latest4[1:])}</div>
    </div>
  </section>

  <section class="two-worlds">
    <div class="wrap tw-grid">
      <div class="tw tw-tla reveal">
        <p class="eyebrow">Journal one</p>
        <h2>The Literary Affair</h2>
        <p>A creative space for books, art, pop culture, poetry and creative expression. Reflections on creativity, culture and life's deeper meanings.</p>
        <a class="btn" href="journal.html">Read the journal</a>
      </div>
      <div class="tw tw-wt reveal">
        <p class="eyebrow">Journal two</p>
        <h2>Wheeling Together</h2>
        <p>Leha's journey as a wheelchair user with her partner Ajay. Raising awareness, exploring accessibility and celebrating life on wheels, one adventure at a time.</p>
        <a class="btn light" href="wheeling-together.html">Explore Wheeling Together</a>
      </div>
    </div>
  </section>

  <section class="wrap section">
    <div class="sec-head"><h2 class="sec-title">Find your shelf</h2></div>
    <div class="cat-grid">{cat_tiles}</div>
  </section>

  <section class="poem-band">
    <div class="wrap poem-inner reveal">
      <p class="eyebrow light">From the poetry shelf</p>
      <blockquote class="poem-quote">{'<br>'.join(esc(l) for l in poem_lines)}</blockquote>
      <a class="btn light" href="p/{poem['slug']}.html">Read “{esc(poem['title'])}”</a>
    </div>
  </section>

  <section class="wrap section">
    <div class="sec-head"><h2 class="sec-title">From the archive</h2><a class="more" href="journal.html">See everything →</a></div>
    <div class="grid-3">{''.join(card(i, R) for i in archive_picks)}</div>
  </section>

  <section class="about-strip wrap">
    <div class="as-img reveal"><img src="https://theliteraryaffair.com/wp-content/uploads/2024/11/san00267.jpg?w=900" alt="Leha Divakar" loading="lazy"></div>
    <div class="as-copy reveal">
      <p class="eyebrow">Hi, I'm Leha</p>
      <h2>“When it comes to storytelling and design, less is often more.”</h2>
      <p>Creative strategist with over six years in design, content creation and digital marketing. I write here about the things I love and the life I live.</p>
      <div class="hero-cta"><a class="btn" href="about.html">More about me</a><a class="btn ghost" href="mailto:workwithleha@gmail.com">Work with me</a></div>
    </div>
  </section>

  <section class="wrap section">
    <div class="subscribe reveal">
      <div><h2>Letters from the journal</h2><p>New posts by email. Join 244 other readers. No spam, ever.</p></div>
      <form class="sub-form" novalidate>
        <label class="sr" for="sub-email">Email address</label>
        <input id="sub-email" type="email" placeholder="Your email address" autocomplete="email" required>
        <button class="btn" type="submit">Subscribe</button>
        <p class="sub-msg" role="status" aria-live="polite"></p>
      </form>
    </div>
  </section>
</main>
""" + footer(R)
write("index.html", home)

# journal / archive
index_data = [dict(s=i["slug"], t=i["title"], d=i["date"], dh=i["dateh"], c=i["cat"], cs=i["catslug"], side=i["side"],
                   im=img(i["img"], 640) if i["img"] else "", e=i["ex"], m=i["mins"]) for i in items]
chips = '<button class="chip" data-c="" aria-pressed="true">Everything <span>%d</span></button>' % len(items) + "".join(
    f'<button class="chip {c[2]}" data-c="{c[1]}" aria-pressed="false">{esc(c[0])} <span>{counts[c[0]]}</span></button>'
    for c in CATS if counts.get(c[0]))
journal = head("Journal · The Literary Affair", "Every poem, essay, review and story on The Literary Affair.", R) + header(R, "journal") + f"""
<main id="main">
  <section class="page-hero wrap">
    <p class="eyebrow">The journal</p>
    <h1 class="page-title">Everything, <em>since 2017</em></h1>
    <p class="hero-sub" id="j-desc">Poems, essays, reviews and stories. Pick a shelf or search.</p>
  </section>
  <section class="wrap">
    <div class="j-tools">
      <div class="search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg><label class="sr" for="q">Search the journal</label><input id="q" type="search" placeholder="Search titles and words…"></div>
      <div class="chips" role="group" aria-label="Filter by shelf">{chips}</div>
    </div>
    <p class="j-count" role="status" aria-live="polite"></p>
    <div class="j-list" id="j-list"></div>
  </section>
</main>
<script>window.TLA_INDEX={json.dumps(index_data, ensure_ascii=False)};window.TLA_CATS={json.dumps({c[1]:[c[0],c[3]] for c in CATS}, ensure_ascii=False)};</script>
""" + footer(R)
write("journal.html", journal)

# wheeling together page
wt = head("Wheeling Together · The Literary Affair", "Leha and Ajay on disability, accessibility and life on wheels.", R) + header(R, "wt") + f"""
<main id="main">
  <section class="wt-hero">
    <div class="wrap wt-hero-grid">
      <div>
        <p class="eyebrow light">Wheeling Together</p>
        <h1 class="page-title light">Life on wheels, <em>told honestly</em></h1>
        <p class="hero-sub light">Leha shares her journey as a wheelchair user with her partner Ajay. Raising awareness, exploring accessibility and celebrating the beauty of life on wheels, one adventure at a time.</p>
        <div class="hero-cta"><a class="btn light" href="https://www.instagram.com/wheelingtogether/" target="_blank" rel="noopener">Follow @wheelingtogether</a></div>
      </div>
      <div class="wt-photo"><img src="{img(wt_items[0]['img'], 900)}" alt="" ></div>
    </div>
  </section>
  <section class="wrap section">
    <div class="wt-pillars">
      {''.join(f'<div class="pillar reveal"><h2>{esc(c[0])}</h2><p>{esc(c[3])}</p><a class="more" href="journal.html#{c[1]}">{counts.get(c[0],0)} {"piece" if counts.get(c[0],0)==1 else "pieces"} →</a></div>' if counts.get(c[0]) else f'<div class="pillar reveal"><h2>{esc(c[0])}</h2><p>{esc(c[3])}</p><span class="soon">Coming soon</span></div>' for c in CATS if c[2]=="wt")}
    </div>
  </section>
  <section class="wrap section">
    <div class="sec-head"><h2 class="sec-title">Read the stories</h2></div>
    <div class="grid-3">{''.join(card(i, R) for i in wt_items)}</div>
  </section>
</main>
""" + footer(R)
write("wheeling-together.html", wt)

# about
about = head("About Leha · The Literary Affair", "Leha Divakar: writer, creative strategist and wheelchair user.", R) + header(R, "about") + f"""
<main id="main">
  <section class="about-hero wrap">
    <div class="ah-img"><img src="https://theliteraryaffair.com/wp-content/uploads/2024/11/san00267.jpg?w=1100" alt="Leha Divakar"></div>
    <div class="ah-copy">
      <p class="eyebrow">About</p>
      <h1 class="page-title">Hi! I'm <em>Leha.</em></h1>
      <p class="lede"><strong>The Literary Affair</strong> is my creative space where I dive into the worlds of books, art, pop culture, poetry and creative expression, sparking thoughtful conversations that inspire and connect. It's a place where ideas come alive, blending reflections on creativity, culture, and life's deeper meanings.</p>
      <p><strong>Wheeling Together</strong> is where I share my personal journey as a wheelchair user with my partner, <a href="https://www.instagram.com/ajay_savla/" target="_blank" rel="noopener">Ajay</a>. This space is dedicated to raising awareness, exploring accessibility, and celebrating the beauty of life on wheels, one adventure at a time.</p>
      <p>Professionally, creative strategy is my strong point with over six years of experience in design, content creation, and digital marketing. At my workspace, Blogchatter, I focus on crafting engaging community campaigns and building brand stories that resonate across digital platforms. My approach is centred on clear, effective communication, with a belief in simplicity, because when it comes to storytelling and design, less is often more.</p>
    </div>
  </section>
  <section class="wrap section">
    <div class="facts">
      <div class="fact reveal"><span class="fact-n">{len(items)}</span><span class="fact-l">pieces published</span></div>
      <div class="fact reveal"><span class="fact-n">6+</span><span class="fact-l">years in design, content and marketing</span></div>
      <div class="fact reveal"><span class="fact-n">59k+</span><span class="fact-l">reads on the blog</span></div>
      <div class="fact reveal"><span class="fact-n">2017</span><span class="fact-l">first blog post</span></div>
    </div>
  </section>
  <section class="wrap section">
    <div class="contact-grid">
      <div class="contact reveal"><p class="eyebrow">Work with Leha</p><h2>Design, content, creative strategy and Wheeling Together projects</h2><a class="btn" href="mailto:workwithleha@gmail.com">workwithleha@gmail.com</a></div>
      <div class="contact reveal"><p class="eyebrow">Blogchatter</p><h2>For Blogchatter-related queries</h2><a class="btn ghost" href="mailto:leha@theblogchatter.com">leha@theblogchatter.com</a></div>
      <div class="contact reveal"><p class="eyebrow">Media kit</p><h2>Audience, collaborations and rates in one file</h2><a class="btn ghost" href="https://theliteraryaffair.com/wp-content/uploads/2024/11/leha-divakar-media-kit.pdf" target="_blank" rel="noopener">Download the media kit</a></div>
    </div>
  </section>
</main>
""" + footer(R)
write("about.html", about)

# posts
for n, it in enumerate(items):
    newer = items[n - 1] if n > 0 else None
    older = items[n + 1] if n + 1 < len(items) else None
    related = [i for i in items if i["cat"] == it["cat"] and i["slug"] != it["slug"]][:3]
    if len(related) < 3: related += [i for i in items if i not in related and i["slug"] != it["slug"]][:3 - len(related)]
    body = it["body"]
    # drop leading image if identical to featured image
    if it["img"]:
        base = it["img"].split("?")[0]
        m = re.match(r"\s*<figure[^>]*>\s*<img[^>]*src=\"([^\"]+)\"[^>]*>(.*?)</figure>", body, re.S)
        if m and m.group(1).split("?")[0] == base: body = body[m.end():]
    poetry = " is-poem" if it["catslug"] == "poetry" else ""
    m = re.search(r"<p>(.*?)</p>", body, re.S)
    if m:
        inner = m.group(1).strip()
        if re.fullmatch(r"<(em|i)>.*</\1>", inner, re.S):
            body = body[:m.start()] + '<p class="dek">' + m.group(1) + '</p>' + body[m.end():]
            m2 = re.search(r"<p>(?=[^<\s])", body)
        else:
            m2 = m
        if m2 and not poetry:
            body = body[:m2.start()] + '<p class="dropcap">' + body[m2.start()+3:]
    hero = f'<figure class="post-hero"><img src="{img(it["img"], 1600)}" alt="" fetchpriority="high"></figure>' if it["img"] else ""
    nav_html = '<nav class="post-nav wrap" aria-label="More posts">' + \
        (f'<a class="pn prev" href="{older["slug"]}.html"><span>Older</span>{esc(older["title"])}</a>' if older else '<span></span>') + \
        (f'<a class="pn next" href="{newer["slug"]}.html"><span>Newer</span>{esc(newer["title"])}</a>' if newer else '<span></span>') + '</nav>'
    page = head(f'{it["title"]} · The Literary Affair', it["ex"] or it["title"], "../", img(it["img"], 1200)) + header("../") + f"""
<main id="main" class="post">
  <header class="post-head wrap-narrow">
    <a class="kicker {it['side']}" href="../journal.html#{it['catslug']}">{esc(it['cat'])}</a>
    <h1 class="post-title">{esc(it['title'])}</h1>
    <p class="meta">By Leha Divakar · <time datetime="{it['date']}">{it['dateh']}</time> · {it['mins']} min read</p>
  </header>
  {hero}
  <article class="prose wrap-narrow{poetry}">
{body}
  </article>
  <div class="share wrap-narrow">
    <span>Share this</span>
    <button class="chip copy-link" type="button">Copy link</button>
    <a class="chip" target="_blank" rel="noopener" data-share="wa" href="#">WhatsApp</a>
    <a class="chip" target="_blank" rel="noopener" data-share="x" href="#">X</a>
  </div>
  <aside class="author-box wrap-narrow">
    <img src="https://theliteraryaffair.com/wp-content/uploads/2024/11/san00267.jpg?w=200" alt="" loading="lazy">
    <div><p class="ab-name">Leha Divakar</p><p>Writer and creative strategist. Books, poetry, pop culture and life on wheels.</p><a class="more" href="../about.html">About Leha →</a></div>
  </aside>
  {nav_html}
  <section class="wrap section">
    <div class="sec-head"><h2 class="sec-title">Keep reading</h2></div>
    <div class="grid-3">{''.join(card(i, '../') for i in related)}</div>
  </section>
</main>
""" + footer("../")
    write(f"p/{it['slug']}.html", page)

write("404.html", head("Page not found · The Literary Affair", "Page not found", "/the-literary-affair/") + header("/the-literary-affair/") +
      '<main id="main" class="wrap page-hero"><p class="eyebrow">404</p><h1 class="page-title">This page has <em>wandered off.</em></h1><p class="hero-sub">Try the journal instead.</p><div class="hero-cta"><a class="btn" href="/the-literary-affair/journal.html">Browse the journal</a></div></main>' + footer("/the-literary-affair/"))

open(os.path.join(OUT, "README.md"), "w").write(
    "# The Literary Affair: redesign preview\n\nA static redesign concept for theliteraryaffair.com by Veyra Creatives. "
    "Content belongs to Leha Divakar and is shown here only as a design preview.\n")
print("built", len(items), "posts")
