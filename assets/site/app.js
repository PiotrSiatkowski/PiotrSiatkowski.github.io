/* Renders the data/*.json files and walks the hero along the level as you scroll. */
(() => {
  'use strict';
  const $ = (sel) => document.querySelector(sel);

  function el(tag, attrs = {}, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs)) {
      if (value) node.setAttribute(key, value);
    }
    node.append(...children.filter(Boolean));
    return node;
  }

  const tags = (list) => el('ul', { class: 'tags' }, ...list.map((t) => el('li', {}, t)));
  const link = (url, label, attrs = {}) => el('a', { href: url, ...attrs }, label);

  async function load(name, render, target) {
    if (!$(target)) return;
    try {
      const response = await fetch(`data/${name}.json`, { cache: 'no-cache' });
      if (!response.ok) throw new Error(response.status);
      render(await response.json());
    } catch (error) {
      console.error(name, error);
      $(target).replaceChildren(el('li', {}, 'This list did not load. Reload the page to try again.'));
    }
  }

  function project(p) {
    const links = p.links.map((l) =>
      link(l.url, l.label, { class: 'btn btn-small btn-light', 'aria-label': `${l.label}: ${p.title}` }));
    return el('li', { class: 'item' },
      p.image && el('img', { src: p.image, alt: p.alt }),
      el('div', {},
        el('h3', {}, p.title),
        el('p', {}, p.summary),
        tags(p.tags),
        links.length ? el('p', { class: 'links' }, ...links) : el('p', { class: 'pending' }, 'Link coming.')));
  }

  load('projects', (items) => {
    for (const list of document.querySelectorAll('[data-list]')) {
      list.replaceChildren(...items.filter((p) => p.kind === list.dataset.list).map(project));
    }
  }, '[data-list]');

  load('profile', (p) => {
    const hello = $('#greeting');
    hello.append(el('strong', {}, p.greeting.title), ' ', p.greeting.text);
    hello.hidden = false;
    $('#languages').replaceChildren(...p.languages.map((l) => el('li', {}, el('strong', {}, l.name), ` ${l.level}`)));
    $('#tools').replaceChildren(...p.tools.flatMap((g) => [el('dt', {}, g.group), el('dd', {}, g.items.join(', '))]));
  }, '#languages');

  function job(j) {
    return el('li', {},
      el('p', { class: 'when' }, j.dates),
      el('img', { src: `assets/images/companies/${j.logo}`, alt: '' }),
      el('div', {},
        el('h3', {}, j.role),
        el('p', { class: 'company' }, j.url ? link(j.url, j.company) : j.company),
        j.impact && el('p', {}, j.impact),
        j.clients && el('ul', { class: 'clients', 'aria-label': `Client projects at ${j.company}` }, ...j.clients.map(job))));
  }

  load('jobs', (jobs) => {
    $('#jobs').replaceChildren(...jobs.map(job));
  }, '#jobs');

  load('education', (items) => {
    $('#education').replaceChildren(...items.map((e) =>
      el('li', {}, el('strong', {}, e.title), el('br'), `${e.school}, ${e.dates}`)));
  }, '#education');

  load('lab', (entries) => {
    const sorted = [...entries].sort((a, b) => b.date.localeCompare(a.date));
    const rows = sorted.map((e) => el('li', {},
      el('time', { datetime: e.date }, e.date),
      el('div', {}, el('h3', {}, e.url ? link(e.url, e.title) : e.title), el('p', {}, e.summary), tags(e.tags || []))));
    if (!sorted.length) rows.unshift(el('li', { class: 'empty' }, 'Nothing written yet. The first entry lands here.'));
    $('#lab-list').replaceChildren(...rows);
  }, '#lab-list');

  load('music', (items) => {
    $('#music').replaceChildren(...items.map((m) => el('li', {},
      el('img', { src: 'assets/site/cassette.svg', alt: '' }),
      link(m.url, m.artist),
      m.note && el('p', {}, m.note))));
  }, '#music');

  /* GitHub: the newest releases and deploys across all public repositories. No pull requests or pushes. */
  const USER = 'PiotrSiatkowski';
  const CACHE = 'github-feed';

  async function api(path) {
    const response = await fetch(`https://api.github.com/${path}`);
    if (!response.ok) throw new Error(response.status);
    return response.json();
  }

  async function shipped() {
    const repos = (await api(`users/${USER}/repos?per_page=100&type=owner&sort=pushed`)).filter((r) => !r.fork);
    const found = await Promise.all(repos.map(async (repo) => {
      const releases = await api(`repos/${repo.full_name}/releases?per_page=2`);
      /* Only repositories with Pages have deploys here; skipping the rest saves rate limit. */
      const deploys = repo.has_pages ? await api(`repos/${repo.full_name}/deployments?per_page=1`) : [];
      const site = repo.name.toLowerCase() === `${USER}.github.io`.toLowerCase();
      return [
        ...releases.map((r) => ({ text: `Released ${repo.name} ${r.tag_name.replace(`${repo.name}@`, '')}`, url: r.html_url, date: r.published_at })),
        ...deploys.map((d) => ({ text: `Deployed ${site ? 'this site' : repo.name}`, url: `${repo.html_url}/deployments`, date: d.created_at })),
      ];
    }));
    return found.flat().sort((x, y) => y.date.localeCompare(x.date)).slice(0, 6);
  }

  async function feed() {
    const list = $('#feed');
    if (!list) return;
    const say = (text) => list.replaceChildren(el('li', {}, text));
    /* Each visit costs several API calls out of 60 an hour, so the result is kept for an hour. */
    let cached = null;
    try { cached = JSON.parse(localStorage.getItem(CACHE)); } catch { /* storage blocked */ }
    let rows = cached && Date.now() - cached.at < 3600000 ? cached.rows : null;
    if (!rows) {
      try {
        rows = await shipped();
        try { localStorage.setItem(CACHE, JSON.stringify({ at: Date.now(), rows })); } catch { /* storage blocked */ }
      } catch (error) {
        console.warn('GitHub feed', error);
        rows = cached && cached.rows;
        if (!rows) return say('GitHub is not answering right now. Open the profile to see recent work.');
      }
    }
    if (!rows.length) return say('No releases or deploys yet. The profile has the full history.');
    list.replaceChildren(...rows.map((r) => el('li', {},
      link(r.url, r.text),
      el('time', { datetime: r.date }, new Date(r.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })))));
  }
  feed();

  /* Phones start with a short version of the long sections. */
  for (const button of document.querySelectorAll('[data-more]')) {
    const section = document.getElementById(button.dataset.more);
    const closed = button.textContent;
    button.addEventListener('click', () => {
      const open = section.classList.toggle('open');
      button.setAttribute('aria-expanded', String(open));
      button.textContent = open ? 'Show fewer' : closed;
      if (!open) button.scrollIntoView({ block: 'center' });
    });
  }

  const year = $('#year');
  if (year) year.textContent = new Date().getFullYear();

  /* The walker: scroll position moves the hero; the legs swap while moving. */
  const root = document.documentElement;
  let queued = false;
  let steps = 0;
  /* Same ledges as tools/pixel-art.py: [left, width, top] in art pixels. */
  const ledges = [[0, 70, 72], [82, 70, 80], [164, 70, 66], [246, 70, 76], [328, 68, 64], [408, 72, 72]];
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const level = $('.level-hero');
  function place(t) {
    if (!level) return;
    const x = 26 + (still.matches ? 0 : t) * 414; /* centre of the hero */
    const i = ledges.findIndex(([left, width]) => x <= left + width);
    const [left, , top] = ledges[i];
    let y = top;
    if (x < left) { /* over the lava: hop from the previous ledge */
      const [pl, pw, pt] = ledges[i - 1];
      const f = (x - pl - pw) / (left - pl - pw);
      y = pt + (top - pt) * f - 40 * f * (1 - f);
    }
    level.style.setProperty('--hx', x.toFixed(2));
    level.style.setProperty('--hy', y.toFixed(2));
  }
  function walk() {
    queued = false;
    const max = root.scrollHeight - innerHeight;
    const progress = max > 0 ? Math.min(1, scrollY / max) : 0;
    root.style.setProperty('--progress', progress.toFixed(4));
    place(Math.min(1, scrollY / Math.max(1, innerHeight * 0.5)));
    steps += 1;
    root.classList.toggle('stride', steps % 8 < 4);
  }
  addEventListener('scroll', () => {
    if (!queued) { queued = true; requestAnimationFrame(walk); }
  }, { passive: true });
  walk();

  /* Mark the stage you are standing in. */
  const stageLinks = [...document.querySelectorAll('.hud nav a[href^="#"]')];
  const seen = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      for (const a of stageLinks) {
        if (a.hash === `#${entry.target.id}`) a.setAttribute('aria-current', 'true');
        else a.removeAttribute('aria-current');
      }
    }
  }, { rootMargin: '-35% 0px -55% 0px' });
  document.querySelectorAll('.stage').forEach((s) => seen.observe(s));
})();
