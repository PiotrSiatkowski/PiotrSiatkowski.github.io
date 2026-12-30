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
      const response = await fetch(`data/${name}.json`);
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
    const now = $('#now');
    now.append(el('strong', {}, p.now.label), ' ', link(p.now.url, p.now.text));
    now.hidden = false;
    $('#languages').replaceChildren(...p.languages.map((l) => el('li', {}, el('strong', {}, l.name), ` ${l.level}`)));
    $('#tools').replaceChildren(...p.tools.flatMap((g) => [el('dt', {}, g.group), el('dd', {}, g.items.join(', '))]));
  }, '#languages');

  load('jobs', (jobs) => {
    $('#jobs').replaceChildren(...jobs.map((j) => el('li', {},
      el('p', { class: 'when' }, j.dates),
      el('img', { src: `assets/images/companies/${j.logo}`, alt: '' }),
      el('div', {},
        el('h3', {}, j.role),
        el('p', { class: 'company' }, j.url ? link(j.url, j.company) : j.company),
        ...(j.impact ? [el('p', {}, j.impact)] : [])))));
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

  /* GitHub: recent public events, with repeats merged. */
  async function feed() {
    const list = $('#feed');
    if (!list) return;
    const say = (text) => list.replaceChildren(el('li', {}, text));
    const verbs = {
      PushEvent: () => 'Pushed code to',
      PullRequestEvent: (p) => `${p.action === 'opened' ? 'Opened' : p.action === 'merged' ? 'Merged' : 'Updated'} a pull request in`,
      ReleaseEvent: (p) => `Released ${p.release.tag_name} in`,
      CreateEvent: (p) => `Created a ${p.ref_type} in`,
      IssuesEvent: (p) => `${p.action === 'opened' ? 'Opened' : 'Updated'} an issue in`,
    };
    try {
      const response = await fetch('https://api.github.com/users/PiotrSiatkowski/events/public?per_page=30');
      if (!response.ok) throw new Error(response.status);
      const rows = new Map();
      for (const event of await response.json()) {
        const verb = verbs[event.type];
        if (!verb) continue;
        const name = event.repo.name;
        const text = `${verb(event.payload)} ${name.split('/')[1]}`;
        if (!rows.has(text)) rows.set(text, { text, url: `https://github.com/${name}`, date: event.created_at });
        if (rows.size === 6) break;
      }
      if (!rows.size) return say('No public activity in the last weeks. The profile has the full history.');
      list.replaceChildren(...[...rows.values()].map((r) => el('li', {},
        link(r.url, r.text),
        el('time', { datetime: r.date }, new Date(r.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })))));
    } catch (error) {
      console.warn('GitHub feed', error);
      say('GitHub is not answering right now. Open the profile to see recent work.');
    }
  }
  feed();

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
    place(Math.min(1, scrollY / (innerHeight * 0.5)));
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
