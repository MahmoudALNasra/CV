(() => {
  'use strict';

  // The page reads the public CV repo directly, so pushing to the repo updates the site.
  const REPO = 'MahmoudALNasra/CV';
  const BRANCH = 'main';
  const TREE_URL = `https://api.github.com/repos/${REPO}/git/trees/${BRANCH}?recursive=1`;
  const DATA_URL = `https://raw.githubusercontent.com/${REPO}/${BRANCH}/portfolio.json`;

  // A resume is any PDF inside a folder named YYYY-MM-DD. The newest folder wins.
  const RESUME_RE = /^(\d{4})-(\d{2})-(\d{2})\/[^/]+\.pdf$/i;
  const CACHE_KEY = 'latest-resume-v1';
  const CACHE_MS = 10 * 60 * 1000;

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = String(text);
    return node;
  };

  /* ---------- Resume ---------- */

  function pickLatest(paths) {
    const found = paths.filter((p) => RESUME_RE.test(p));
    found.sort((a, b) => (a.slice(0, 10) === b.slice(0, 10) ? a.localeCompare(b) : b.localeCompare(a)));
    return found[0] || null;
  }

  function resumeDate(path) {
    const m = RESUME_RE.exec(path);
    if (!m) return '';
    const date = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
    return new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' }).format(date);
  }

  function applyResume(path) {
    if (typeof path !== 'string' || !RESUME_RE.test(path)) return false;
    const file = encodeURIComponent(path);
    $$('[data-resume-view]').forEach((a) => { a.href = `/resume?f=${file}`; });
    $$('[data-resume-download]').forEach((a) => { a.href = `/resume?f=${file}&dl=1`; });

    const note = $('#resume-note');
    if (note) note.textContent = `Updated ${resumeDate(path)}.`;
    return true;
  }

  async function latestFromGitHub() {
    try {
      const cached = JSON.parse(sessionStorage.getItem(CACHE_KEY) || 'null');
      if (cached && Date.now() - cached.t < CACHE_MS) return cached.path;
    } catch (_) { /* storage unavailable */ }

    const res = await fetch(TREE_URL, { headers: { Accept: 'application/vnd.github+json' } });
    if (!res.ok) throw new Error(`GitHub API ${res.status}`);
    const data = await res.json();
    const path = pickLatest((data.tree || []).filter((n) => n.type === 'blob').map((n) => n.path));
    if (path) {
      try { sessionStorage.setItem(CACHE_KEY, JSON.stringify({ t: Date.now(), path })); } catch (_) { /* ignore */ }
    }
    return path;
  }

  /* ---------- Projects and skills ---------- */

  function renderProjects(list) {
    const root = $('#project-list');
    if (!root || !Array.isArray(list)) return;
    const frag = document.createDocumentFragment();
    list.slice(0, 12).forEach((p, i) => {
      if (!p || typeof p.title !== 'string') return;
      const card = el('article', 'project');
      if (p.kind) card.append(el('p', 'kind', p.kind));
      card.append(el('h3', '', p.title));
      if (p.summary) card.append(el('p', 'summary', p.summary));
      if (typeof p.url === 'string' && /^https:\/\//.test(p.url)) {
        const more = el('p', 'more');
        const link = el('a', '', `${p.linkText || 'View project'} →`);
        link.href = p.url;
        link.id = `project-link-${i + 1}`;
        link.rel = 'noopener';
        more.append(link);
        card.append(more);
      }
      if (Array.isArray(p.tags) && p.tags.length) {
        const tags = el('ul', 'tags');
        p.tags.slice(0, 10).forEach((t) => tags.append(el('li', 'tag', t)));
        card.append(tags);
      }
      frag.append(card);
    });
    root.replaceChildren(frag);
  }

  function renderSkills(groups) {
    const root = $('#skill-list');
    if (!root || !Array.isArray(groups)) return;
    const frag = document.createDocumentFragment();
    groups.slice(0, 8).forEach((g) => {
      if (!g || typeof g.group !== 'string' || !Array.isArray(g.items)) return;
      const block = el('div', 'skill-group');
      block.append(el('h3', '', g.group));
      const tags = el('ul', 'tags');
      g.items.slice(0, 24).forEach((s) => tags.append(el('li', 'tag', s)));
      block.append(tags);
      frag.append(block);
    });
    root.replaceChildren(frag);
  }

  function render(data) {
    renderProjects(data.projects);
    renderSkills(data.skills);
  }

  function inlineData() {
    try { return JSON.parse($('#portfolio-data').textContent); } catch (_) { return {}; }
  }

  async function liveData() {
    try {
      const res = await fetch(DATA_URL, { cache: 'no-cache' });
      if (!res.ok) return null;
      const data = await res.json();
      return data && Array.isArray(data.projects) ? data : null;
    } catch (_) {
      return null;
    }
  }

  /* ---------- Small touches ---------- */

  function setupNav() {
    const links = new Map($$('.nav a').map((a) => [a.getAttribute('href').slice(1), a]));
    if (!links.size || !('IntersectionObserver' in window)) return;
    const spy = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        const link = links.get(entry.target.id);
        if (!link) return;
        if (entry.isIntersecting) {
          links.forEach((a) => a.removeAttribute('aria-current'));
          link.setAttribute('aria-current', 'true');
        } else if (link.getAttribute('aria-current')) {
          link.removeAttribute('aria-current');
        }
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    links.forEach((_, id) => { const section = document.getElementById(id); if (section) spy.observe(section); });
  }

  function setupReveal() {
    if (!('IntersectionObserver' in window)) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const targets = $$('.project, .skill-group, .contact-card');
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.remove('reveal-pending');
        io.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    targets.forEach((node) => {
      if (node.classList.contains('reveal')) return;
      if (node.getBoundingClientRect().top < window.innerHeight) return; // already on screen
      node.classList.add('reveal', 'reveal-pending');
      io.observe(node);
    });
  }

  /* ---------- Start ---------- */

  async function start() {
    // The projects and skills are already in the HTML (written in by build.py).
    const baked = inlineData();
    const list = $('#project-list');
    if (list && !list.children.length) render(baked);
    setupNav();
    setupReveal();

    const year = $('#footer-year');
    if (year) year.textContent = String(new Date().getFullYear());

    const livePromise = liveData();
    const latestPromise = latestFromGitHub().catch(() => null);

    // Redraw only if portfolio.json in the repo has changed since the last deploy.
    const live = await livePromise;
    if (live && JSON.stringify(live) !== JSON.stringify(baked)) {
      render(live);
      setupReveal();
    }

    const latest = await latestPromise;
    if (!applyResume(latest)) {
      const data = live || baked;
      applyResume(data && data.resume && data.resume.path);
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
