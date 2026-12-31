/** Small progressive enhancements. Every page works without this script. */
export {};
const root = document.documentElement;
root.classList.add('js');

type PrefKey = 'size' | 'theme' | 'font' | 'motion';
const PREF_KEYS: PrefKey[] = ['size', 'theme', 'font', 'motion'];

function readPrefs(): Partial<Record<PrefKey, string>> {
  try {
    return JSON.parse(localStorage.getItem('tla-prefs') ?? '{}') as Partial<Record<PrefKey, string>>;
  } catch {
    return {};
  }
}

function savePrefs(p: Partial<Record<PrefKey, string>>): void {
  try {
    localStorage.setItem('tla-prefs', JSON.stringify(p));
  } catch {
    /* storage may be blocked; settings still apply for this page */
  }
}

/* header state and reading progress */
const head = document.querySelector<HTMLElement>('.site-head');
const bar = document.querySelector<HTMLElement>('.progress span');
const prose = document.querySelector<HTMLElement>('.post .prose');
function onScroll(): void {
  head?.classList.toggle('scrolled', window.scrollY > 24);
  if (bar && prose) {
    const r = prose.getBoundingClientRect();
    const total = Math.max(1, r.height - window.innerHeight * 0.6);
    const p = Math.min(1, Math.max(0, (-r.top + window.innerHeight * 0.2) / total));
    bar.style.width = `${p * 100}%`;
  }
}
window.addEventListener('scroll', onScroll, { passive: true });
onScroll();

/* mobile menu */
const menuBtn = document.querySelector<HTMLButtonElement>('.menu-open');
const drawer = document.getElementById('drawer');
function setMenu(open: boolean): void {
  if (!menuBtn || !drawer) return;
  drawer.hidden = !open;
  menuBtn.setAttribute('aria-expanded', String(open));
  menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  head?.classList.toggle('open', open);
}
menuBtn?.addEventListener('click', () => setMenu(drawer?.hidden !== false));

/* reading settings dialog */
const panel = document.getElementById('a11y');
const opener = document.querySelector<HTMLButtonElement>('.a11y-open');
let prefs = readPrefs();
function syncPrefs(): void {
  document.querySelectorAll<HTMLElement>('.seg').forEach((seg) => {
    const key = seg.dataset['pref'] as PrefKey;
    const value = prefs[key] ?? '';
    seg.querySelectorAll<HTMLButtonElement>('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset['v'] === value)));
  });
}
function setPref(key: PrefKey, value: string): void {
  if (value) {
    prefs[key] = value;
    root.dataset[key] = value;
  } else {
    delete prefs[key];
    delete root.dataset[key];
  }
  savePrefs(prefs);
  syncPrefs();
}
document.querySelectorAll<HTMLButtonElement>('.seg button').forEach((b) => {
  b.addEventListener('click', () => {
    const key = (b.parentElement as HTMLElement).dataset['pref'] as PrefKey;
    setPref(key, b.dataset['v'] ?? '');
  });
});
document.querySelector('.a11y-reset')?.addEventListener('click', () => {
  PREF_KEYS.forEach((k) => delete root.dataset[k]);
  prefs = {};
  savePrefs(prefs);
  syncPrefs();
});
function openPanel(): void {
  if (!panel) return;
  panel.hidden = false;
  syncPrefs();
  panel.querySelector<HTMLButtonElement>('.a11y-close')?.focus();
}
function closePanel(): void {
  if (!panel || panel.hidden) return;
  panel.hidden = true;
  opener?.focus();
}
opener?.addEventListener('click', () => (panel?.hidden ? openPanel() : closePanel()));
panel?.addEventListener('click', (e) => { if (e.target === panel) closePanel(); });
panel?.querySelector('.a11y-close')?.addEventListener('click', closePanel);
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    closePanel();
    if (drawer && !drawer.hidden) { setMenu(false); menuBtn?.focus(); }
  }
  /* keep keyboard focus inside the open dialog */
  if (e.key === 'Tab' && panel && !panel.hidden) {
    const items = [...panel.querySelectorAll<HTMLElement>('button')];
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last?.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
  }
});

/* reveal on scroll */
const reveals = document.querySelectorAll<HTMLElement>('.reveal');
if ('IntersectionObserver' in window) {
  const io = new IntersectionObserver((entries) => {
    for (const en of entries) if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
  }, { rootMargin: '0px 0px -6% 0px' });
  reveals.forEach((el) => io.observe(el));
} else reveals.forEach((el) => el.classList.add('in'));

/* archive rail buttons */
const rail = document.querySelector<HTMLElement>('.rail');
const prev = document.querySelector<HTMLButtonElement>('.rail-prev');
const next = document.querySelector<HTMLButtonElement>('.rail-next');
function railState(): void {
  if (!rail || !prev || !next) return;
  prev.disabled = rail.scrollLeft < 8;
  next.disabled = rail.scrollLeft + rail.clientWidth > rail.scrollWidth - 8;
}
const step = (dir: number): void => rail?.scrollBy({ left: dir * rail.clientWidth * 0.8, behavior: root.dataset['motion'] === 'off' ? 'auto' : 'smooth' });
prev?.addEventListener('click', () => step(-1));
next?.addEventListener('click', () => step(1));
rail?.addEventListener('scroll', railState, { passive: true });
rail?.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
  if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
});
railState();

/* subscribe form: preview only until a newsletter service is connected */
const form = document.querySelector<HTMLFormElement>('.sub-form');
form?.addEventListener('submit', (e) => {
  e.preventDefault();
  const input = form.querySelector<HTMLInputElement>('input');
  const msg = form.querySelector<HTMLElement>('.sub-msg');
  if (!input || !msg) return;
  const ok = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(input.value.trim());
  input.setAttribute('aria-invalid', String(!ok));
  msg.classList.toggle('error', !ok);
  if (!ok) {
    msg.textContent = 'That email address looks incomplete. Please check it and try again.';
    input.focus();
    return;
  }
  msg.textContent = `Thank you! ${input.value.trim()} is noted. (Preview: sign-ups go live with the new site.)`;
  form.reset();
});

/* copy link */
const copyBtn = document.querySelector<HTMLButtonElement>('.copy-link');
copyBtn?.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(location.href);
    copyBtn.textContent = 'Link copied';
  } catch {
    copyBtn.textContent = 'Copy failed: use the address bar';
  }
  setTimeout(() => { copyBtn.textContent = 'Copy link'; }, 2400);
});

/* journal search: filters the server-rendered list */
const q = document.querySelector<HTMLInputElement>('#q');
const list = document.getElementById('j-list');
if (q && list) {
  const rows = [...list.querySelectorAll<HTMLElement>('.j-row')];
  const groups = [...list.querySelectorAll<HTMLElement>('.j-group')];
  const empty = list.querySelector<HTMLElement>('.j-empty');
  const count = document.querySelector<HTMLElement>('.j-count');
  const clear = document.querySelector<HTMLButtonElement>('.q-clear');
  const apply = (): void => {
    const term = q.value.trim().toLowerCase();
    let shown = 0;
    for (const r of rows) {
      const hit = !term || (r.dataset['search'] ?? '').includes(term);
      r.hidden = !hit;
      if (hit) shown++;
    }
    groups.forEach((g) => { g.hidden = !g.querySelector('.j-row:not([hidden])'); });
    if (empty) empty.hidden = shown > 0;
    if (clear) clear.hidden = !term;
    if (count) count.textContent = `${shown} ${shown === 1 ? 'piece' : 'pieces'}${term ? ` matching “${q.value.trim()}”` : ''}`;
    const u = new URL(location.href);
    if (term) u.searchParams.set('q', q.value.trim()); else u.searchParams.delete('q');
    history.replaceState(null, '', u);
  };
  q.addEventListener('input', apply);
  clear?.addEventListener('click', () => { q.value = ''; apply(); q.focus(); });
  const initial = new URL(location.href).searchParams.get('q');
  if (initial) q.value = initial;
  if (location.hash === '#search') q.focus();
  apply();
}
