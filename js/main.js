/*
 * main.js
 * ---------------------------------------------------------------------------
 * Runs on every page. It loads the two data files, then:
 *   - wires up the shared interface (theme, menu, scroll progress, toasts)
 *   - on index.html, builds every section from data/site.json
 *   - on project.html, hands over to the case-study builder in projects.js
 *
 * You should not need to edit this file to change content. Edit the JSON files.
 * ---------------------------------------------------------------------------
 */

import {
  $,
  $$,
  el,
  isTodo,
  filled,
  slug,
  icon,
  badge,
  safeUrl,
  externalLink,
  prefersReducedMotion,
  observeReveals,
  loadData,
  projectUrl,
  toolCounts,
  renderFeatured,
  initProjectGrid,
  initProjectPage,
  refreshCharts,
} from './projects.js?v=20261224g';

const SKILL_ICONS_PATH = 'assets/img/icons/'; // logos from Simple Icons (CC0), stored with the site
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/* Shared interface --------------------------------------------------------- */

function toast(message) {
  const region = $('#toast-region');
  if (!region) return;
  const node = el('div', { class: 'toast', text: message });
  region.append(node);
  window.setTimeout(() => {
    node.classList.add('is-leaving');
    window.setTimeout(() => node.remove(), 300);
  }, 2600);
}

/** Scrolls with the smooth-scroll engine when it is running, or natively. */
function smoothTo(target, { instant = false } = {}) {
  const lenis = window.__lenis;
  const offset = -((document.getElementById('site-header')?.offsetHeight || 64) + 24);
  if (lenis && !instant) {
    lenis.scrollTo(target, { offset: typeof target === 'number' ? 0 : offset });
    return;
  }
  if (typeof target === 'number') window.scrollTo({ top: target, behavior: instant || prefersReducedMotion() ? 'auto' : 'smooth' });
  else if (target) target.scrollIntoView({ behavior: instant || prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
}

function initTheme() {
  const root = document.documentElement;
  const button = $('#theme-toggle');
  const themeColor = $('meta[name="theme-color"]');

  const apply = (theme, save) => {
    root.setAttribute('data-theme', theme);
    if (button) button.setAttribute('aria-label', theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
    if (themeColor) themeColor.setAttribute('content', theme === 'dark' ? '#0f0709' : '#faf1e7');
    if (save) {
      try {
        localStorage.setItem('theme-v2', theme);
      } catch (error) {
        /* private browsing: the choice simply is not remembered */
      }
      document.dispatchEvent(new CustomEvent('themechange', { detail: theme }));
    }
  };

  apply(root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light', false);
  if (button) button.addEventListener('click', () => apply(root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark', true));
  document.addEventListener('themechange', refreshCharts);
}

function initScrollUi() {
  const header = $('#site-header');
  const bar = $('#progress-bar');
  const toTop = $('#to-top');
  const pill = $('#avail-pill');
  const navPill = $('#nav-avail');
  const contact = $('#contact');
  const isHome = document.body.dataset.page === 'home';
  let contactVisible = false;
  let ticking = false;

  const update = () => {
    ticking = false;
    const y = window.scrollY;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const past = y > window.innerHeight * 0.6;
    if (header) header.classList.toggle('is-scrolled', y > 8);
    if (bar) bar.style.transform = `scaleX(${max > 0 ? Math.min(1, y / max) : 0})`;
    if (toTop) toTop.classList.toggle('is-visible', past);
    if (pill) pill.classList.toggle('is-visible', past && !contactVisible);
    // On the home page the hero already shows the badge, so the header copy waits until you scroll.
    if (navPill) navPill.classList.toggle('is-visible', !isHome || past);
  };
  const request = () => {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(update);
  };

  window.addEventListener('scroll', request, { passive: true });
  window.addEventListener('resize', request, { passive: true });
  update();

  if (contact && 'IntersectionObserver' in window) {
    new IntersectionObserver(
      ([entry]) => {
        contactVisible = entry.isIntersecting;
        request();
      },
      { threshold: 0.15 }
    ).observe(contact);
  }

  if (toTop) {
    toTop.addEventListener('click', () => {
      smoothTo(0);
      const brand = $('.brand');
      if (brand) brand.focus({ preventScroll: true });
    });
  }
}

function initMenu() {
  const button = $('#menu-toggle');
  const menu = $('#mobile-menu');
  const header = $('#site-header');
  if (!button || !menu) return;

  const setOpen = (open) => {
    menu.hidden = !open;
    button.setAttribute('aria-expanded', String(open));
    button.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    header.classList.toggle('is-open', open);
  };

  button.addEventListener('click', () => setOpen(menu.hidden));
  menu.addEventListener('click', (event) => {
    if (event.target.closest('a')) setOpen(false);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !menu.hidden) {
      setOpen(false);
      button.focus();
    }
  });
  window.matchMedia('(min-width: 62rem)').addEventListener('change', (event) => {
    if (event.matches) setOpen(false);
  });
}

/* Data binding helpers ----------------------------------------------------- */

const getPath = (object, path) => path.split('.').reduce((value, key) => (value === null || value === undefined ? undefined : value[key]), object);

/** Fill every element that has data-bind="some.path" with text from site.json. */
function bindText(site) {
  for (const node of $$('[data-bind]')) {
    const value = getPath(site, node.dataset.bind);
    if (isTodo(value)) {
      if (!node.textContent.trim()) node.hidden = true;
      continue;
    }
    node.textContent = value;
  }
}

function bindResume(site) {
  const href = safeUrl(site.person?.resume);
  const fileName = `${(site.person?.name || 'Resume').trim().replace(/\s+/g, '-')}-Resume.pdf`;
  for (const link of $$('[data-resume]')) {
    if (!href) {
      link.hidden = true;
      continue;
    }
    link.setAttribute('href', href);
    link.setAttribute('download', fileName);
  }
}

function parseYm(value) {
  const match = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(value || '');
  return match ? new Date(Number(match[1]), Number(match[2]) - 1, match[3] ? Number(match[3]) : 1) : null;
}

const monthDiff = (from, to) => (to.getFullYear() - from.getFullYear()) * 12 + (to.getMonth() - from.getMonth());
const monthYear = (date) => `${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
const longDate = (date) => `${MONTHS_LONG[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`;

function initFooter(site) {
  const copy = $('#footer-copy');
  const updated = $('#footer-updated');
  if (copy) copy.textContent = `© ${new Date().getFullYear()} ${site.person?.name || ''}`;
  const date = parseYm(site.site?.last_updated);
  if (updated && date) {
    updated.replaceChildren('Last updated ', el('time', { datetime: site.site.last_updated, text: longDate(date) }));
  }
}

/* Home page sections ------------------------------------------------------- */

function renderHero(site) {
  const nameHost = $('.hero__name');
  const words = String(site.person?.name || '').trim().split(/\s+/).filter(Boolean);
  if (nameHost && words.length) {
    nameHost.replaceChildren(...words.map((word) => el('span', { class: 'hero__name-line', text: word })));
  }
  const host = $('#hero-roles');
  const roles = filled(site.hero?.roles);
  if (host && roles.length) {
    host.append(el('span', { text: site.hero.rotator_label || 'Open to roles as' }));
    if (prefersReducedMotion() || roles.length === 1) {
      host.append(el('span', { class: 'hero__roles-static', text: roles.join(', ') }));
    } else {
      const items = roles.map((role, index) => el('span', { class: `rotator__item${index === 0 ? ' is-active' : ''}`, text: role }));
      host.append(el('span', { class: 'rotator', 'aria-hidden': 'true' }, items), el('span', { class: 'sr-only', text: roles.join(', ') }));
      let current = 0;
      window.setInterval(() => {
        if (document.hidden) return;
        const leaving = items[current];
        current = (current + 1) % items.length;
        leaving.classList.remove('is-active');
        leaving.classList.add('is-leaving');
        items[current].classList.add('is-active');
        window.setTimeout(() => leaving.classList.remove('is-leaving'), 500);
      }, 2600);
    }
  }

  const meta = $('#hero-meta');
  if (meta) {
    const education = site.education || {};
    const parts = [[education.program, education.school].filter(Boolean).join(', '), site.person?.location].filter((part) => !isTodo(part));
    meta.textContent = parts.length ? `${parts.join('. ')}.` : '';
  }

  // Show the hero once its font is ready (or after a short wait), so the headline
  // never re-wraps in front of the visitor and nothing jumps.
  const inner = $('#hero-inner');
  if (inner) {
    const show = () => inner.classList.add('is-ready');
    if (document.fonts && document.fonts.load) {
      const timeout = new Promise((resolve) => window.setTimeout(resolve, 1200));
      Promise.race([document.fonts.load('600 1em "Plus Jakarta Sans"'), timeout]).then(show, show);
    } else {
      show();
    }
  }
}

function computeStat(source, site, projects) {
  const phases = site.journey?.phases || [];
  const coursesWith = (status) => phases.filter((phase) => slug(phase.status) === status).flatMap((phase) => phase.courses || []).length;
  const withStatus = (...statuses) => projects.filter((project) => statuses.includes(slug(project.status))).length;
  const sources = {
    projects_total: () => projects.length,
    projects_active: () => withStatus('in-progress', 'completed'),
    projects_completed: () => withStatus('completed'),
    tools: () => (site.skills?.groups || []).flatMap((group) => group.tools || []).length,
    datasets: () => new Set(projects.map((project) => project.dataset?.url).filter(Boolean)).size,
    courses_current: () => coursesWith('in-progress'),
    courses_completed: () => coursesWith('completed'),
    certifications_earned: () => (site.certifications?.items || []).filter((item) => slug(item.status) === 'earned').length,
  };
  return sources[source] ? sources[source]() : 0;
}

function animateCount(node, target) {
  if (prefersReducedMotion() || target === 0) {
    node.textContent = String(target);
    return;
  }
  const duration = 900;
  const start = performance.now();
  const step = (now) => {
    const progress = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - progress, 3);
    node.textContent = String(Math.round(target * eased));
    if (progress < 1) window.requestAnimationFrame(step);
  };
  window.requestAnimationFrame(step);
}

function renderStats(site, projects) {
  const host = $('#stats-list');
  if (!host) return;
  const stats = (site.stats || []).filter((stat) => !isTodo(stat.label));
  if (!stats.length) {
    host.closest('section').hidden = true;
    return;
  }
  const counters = [];
  for (const stat of stats) {
    const target = typeof stat.value === 'number' ? stat.value : computeStat(stat.source, site, projects);
    const value = el('span', { class: 'stat__value', text: String(target) });
    counters.push({ node: value, target });
    host.append(el('li', { class: 'stat' }, value, el('span', { class: 'stat__label', text: stat.label })));
  }
  if (!('IntersectionObserver' in window)) return;
  const observer = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      counters.forEach(({ node, target }) => animateCount(node, target));
    },
    { threshold: 0.4 }
  );
  observer.observe(host);
}

function renderAbout(site) {
  const about = site.about || {};
  const text = $('#about-text');
  const aside = $('#about-aside');
  const bring = $('#about-bring');

  if (text) text.append(...filled(about.paragraphs).map((paragraph) => el('p', { text: paragraph })));

  if (aside) {
    const photo = safeUrl(site.person?.photo);
    if (photo) {
      aside.append(el('div', { class: 'portrait' }, el('img', { src: photo, alt: site.person.photo_alt || `Portrait of ${site.person.name}`, width: 800, height: 1000, loading: 'lazy', decoding: 'async' })));
    } else {
      const words = (site.person?.name || '').trim().split(/\s+/).filter(Boolean);
      const initials = words.length ? `${words[0][0]}${words.length > 1 ? words[words.length - 1][0] : ''}`.toUpperCase() : '';
      aside.append(el('div', { class: 'portrait portrait--placeholder', role: 'img', 'aria-label': 'Photo coming soon' }, el('span', { 'aria-hidden': 'true', text: initials })));
    }
  }

  // "Currently learning" sits under the About text. Update it monthly in site.json.
  if (text) {
    const learning = about.currently_learning;
    const items = filled(learning?.items);
    if (learning && items.length) {
      text.append(
        el(
          'div',
          { class: 'learning' },
          el('div', { class: 'learning__head' }, el('h3', { class: 'learning__title', text: 'Currently learning' }), isTodo(learning.updated) ? null : el('span', { class: 'learning__date', text: learning.updated })),
          isTodo(learning.intro) ? null : el('p', { text: learning.intro }),
          el('ul', null, items.map((item) => el('li', { text: item })))
        )
      );
    }
  }

  if (bring) {
    const cards = (about.bring || []).filter((item) => !isTodo(item.title) && !isTodo(item.text));
    bring.append(...cards.map((item) => el('div', { class: 'bring__item' }, el('h4', { text: item.title }), el('p', { text: item.text }))));
    if (!cards.length) {
      bring.hidden = true;
      const heading = bring.previousElementSibling;
      if (heading) heading.hidden = true;
    }
  }
}

function renderRecruiterFacts(site) {
  const host = $('#recruiter-facts');
  if (!host) return;
  const education = site.education || {};
  const rows = [
    ['Availability', site.availability?.summary],
    ['Education', [education.program, education.school, education.expected_graduation ? `expected ${education.expected_graduation}` : ''].filter(Boolean).join(', ')],
    ['Top skills', filled(site.recruiter?.top_skills).join(', ')],
    ['Location', [site.person?.location, site.person?.work_preference].filter((part) => !isTodo(part)).join('. ')],
    ['Work authorization', site.recruiter?.work_authorization],
  ];
  for (const [term, detail] of rows) {
    if (isTodo(detail)) continue;
    host.append(el('div', null, el('dt', { text: term }), el('dd', { text: detail })));
  }
}

/** Swap a chip's monogram for its logo, if a logo file exists. */
async function loadSkillIcon(holder, iconSlug) {
  if (!/^[a-z0-9_-]+$/.test(iconSlug)) return;
  try {
    const response = await fetch(`${SKILL_ICONS_PATH}${iconSlug}.svg`);
    if (!response.ok) return;
    const doc = new DOMParser().parseFromString(await response.text(), 'image/svg+xml');
    const path = doc.querySelector('path');
    const d = path && path.getAttribute('d');
    if (!d) return;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    const shape = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    shape.setAttribute('d', d);
    svg.append(shape);
    holder.replaceChildren(svg);
    holder.classList.add('has-logo');
  } catch (error) {
    /* missing file: the monogram stays */
  }
}

const isHexColor = (value) => typeof value === 'string' && /^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(value.trim());

function renderSkills(site, projects, grid) {
  const host = $('#skills-groups');
  if (!host) return;
  const counts = toolCounts(projects);
  const chips = new Map();
  let order = 0;

  for (const group of site.skills?.groups || []) {
    const list = el('ul', { class: 'chip-list' });
    for (const tool of group.tools || []) {
      const count = counts.get(tool.name) || 0;
      const monogram = tool.monogram || tool.name.slice(0, 2);
      const holder = el('span', { class: `skill-chip__icon${monogram.length > 2 ? ' is-long' : ''}`, 'aria-hidden': 'true', text: monogram });
      if (tool.icon) loadSkillIcon(holder, tool.icon);
      const noun = count === 1 ? 'project' : 'projects';
      // A tool with no projects yet is shown, but is not a filter button.
      const chip = el(
        count ? 'button' : 'div',
        count ? {
          class: 'skill-chip',
          type: 'button',
          'aria-pressed': 'false',
          'data-tool': tool.name,
          onclick: () => {
            if (!grid) return;
            grid.setTool(tool.name);
            const target = $('#projects');
            if (target) smoothTo(target);
          },
        } : { class: 'skill-chip is-static', 'data-tool': tool.name },
        el('span', { class: 'skill-chip__tile' }, holder),
        el('span', { class: 'skill-chip__text' }, el('span', { class: 'skill-chip__name', text: tool.name }), isTodo(tool.detail) ? null : el('span', { class: 'skill-chip__detail', text: tool.detail })),
        el('span', { class: 'skill-chip__count', text: count ? `${count} ${noun}` : 'Coursework' }),
        count ? el('span', { class: 'sr-only', text: `. Show ${count === 1 ? 'it' : 'them'}.` }) : null
      );
      // Brand colours come from site.json ("color" for the tile, "ink" for the logo or letters).
      if (isHexColor(tool.color)) chip.style.setProperty('--brand', tool.color.trim());
      if (isHexColor(tool.ink)) chip.style.setProperty('--brand-ink', tool.ink.trim());
      chip.style.setProperty('--i', String(order));
      order += 1;
      chips.set(tool.name, chip);
      list.append(el('li', null, chip));
    }
    const concepts = filled(group.concepts);
    host.append(
      el(
        'div',
        { class: 'skill-group' },
        el('h3', { class: 'skill-group__name', text: group.name }),
        list,
        concepts.length ? el('p', { class: 'concepts', text: `Working vocabulary: ${concepts.join(', ')}.` }) : null
      )
    );
  }

  document.addEventListener('filters:change', (event) => {
    chips.forEach((chip, name) => {
      if (chip.tagName === 'BUTTON') chip.setAttribute('aria-pressed', String(event.detail.tool === name));
    });
  });

  // The chips arrive one after another the first time the section comes into view.
  if (!prefersReducedMotion() && 'IntersectionObserver' in window) {
    host.classList.add('will-animate');
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        host.classList.add('is-in');
      },
      { threshold: 0.2 }
    );
    observer.observe(host);
  }
}

function renderProcess(site, projects) {
  const host = $('#process-steps');
  if (!host) return;
  const steps = (site.process?.steps || []).filter((step) => !isTodo(step.name));
  if (!steps.length) {
    host.closest('section').hidden = true;
    return;
  }
  host.append(...steps.map((step) => el('li', { class: 'process__step' }, el('h3', { class: 'process__name', text: step.name }), el('p', { class: 'process__text', text: step.text }))));
  const example = projects.find((project) => project.featured) || projects[0];
  const link = $('#process-cta');
  if (link && example) link.setAttribute('href', projectUrl(example));
}

function renderJourney(site) {
  const chartHost = $('#journey-chart');
  const listHost = $('#journey-phases');
  const journey = site.journey;
  if (!chartHost || !listHost || !journey) return;

  const start = parseYm(journey.axis?.start);
  const end = parseYm(journey.axis?.end);
  const phases = (journey.phases || []).filter((phase) => parseYm(phase.start) && parseYm(phase.end));
  const milestones = (journey.milestones || []).filter((item) => parseYm(item.date) && !isTodo(item.title));
  const certTargets = (site.certifications?.items || []).filter((item) => parseYm(item.target) && !isTodo(item.name));

  if (start && end && end >= start) {
    const cols = monthDiff(start, end) + 1;
    const clampIndex = (date) => Math.max(0, Math.min(cols - 1, monthDiff(start, date)));
    const body = el('div', { class: 'gantt__body' });

    for (const phase of phases) {
      const from = clampIndex(parseYm(phase.start));
      const to = clampIndex(parseYm(phase.end));
      const bar = el('div', { class: 'gantt__bar', 'data-status': slug(phase.status || ''), text: `${monthYear(parseYm(phase.start))} to ${monthYear(parseYm(phase.end))}` });
      bar.style.gridColumn = `${from + 1} / ${to + 2}`;
      body.append(el('div', { class: 'gantt__row' }, el('div', { class: 'gantt__label', text: phase.title }), el('div', { class: 'gantt__track' }, bar)));
    }

    const milestoneRow = (label, items) => {
      const track = el('div', { class: 'gantt__track' });
      for (const item of items) {
        const index = clampIndex(item.date);
        const onRight = index < 4;
        const marker = el('div', { class: `gantt__milestone${onRight ? ' gantt__milestone--right' : ''}`, text: item.title });
        marker.style.gridColumn = onRight ? `${index + 2} / -1` : `1 / ${index + 2}`;
        track.append(marker);
      }
      return el('div', { class: 'gantt__row' }, el('div', { class: 'gantt__label', text: label }), track);
    };
    if (milestones.length) body.append(milestoneRow('Milestones', milestones.map((item) => ({ title: item.title, date: parseYm(item.date) }))));
    if (certTargets.length) body.append(milestoneRow('Certifications', certTargets.map((item) => ({ title: item.name, date: parseYm(item.target) }))));

    // "Today" marker, only while the current date is inside the chart.
    const today = new Date();
    const afterEnd = new Date(end.getFullYear(), end.getMonth() + 1, 1);
    let todayPosition = null;
    if (today >= start && today < afterEnd) {
      const daysInMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
      todayPosition = ((monthDiff(start, today) + (today.getDate() - 1) / daysInMonth) / cols) * 100;
    }

    const months = Array.from({ length: cols }, (_, i) => new Date(start.getFullYear(), start.getMonth() + i, 1));
    const axis = el(
      'div',
      { class: 'gantt__axis' },
      el(
        'div',
        { class: 'gantt__months' },
        months.map((month, i) =>
          el(
            'span',
            null,
            el('span', { class: 'is-long', text: MONTHS[month.getMonth()] }),
            el('span', { class: 'is-short', text: MONTHS[month.getMonth()][0] }),
            i === 0 || month.getMonth() === 0 ? el('b', { text: String(month.getFullYear()) }) : null
          )
        )
      )
    );

    const summary = [
      `Timeline from ${monthYear(start)} to ${monthYear(end)}.`,
      ...phases.map((phase) => `${phase.title}: ${monthYear(parseYm(phase.start))} to ${monthYear(parseYm(phase.end))}, ${String(phase.status || '').toLowerCase()}.`),
      ...milestones.map((item) => `${item.title}: ${item.label || monthYear(parseYm(item.date))}.`),
    ].join(' ');

    const gantt = el('div', { class: `gantt${todayPosition === null ? '' : ' gantt--today'}`, role: 'img', 'aria-label': summary }, body, axis);
    gantt.style.setProperty('--cols', String(cols));
    if (todayPosition !== null) gantt.style.setProperty('--today', `${todayPosition.toFixed(2)}%`);
    chartHost.append(gantt);
  }

  // The same information as readable text, in date order.
  const entries = [
    ...phases.map((phase) => ({ sort: parseYm(phase.start).getTime(), phase })),
    ...milestones.map((milestone) => ({ sort: parseYm(milestone.date).getTime() + 1, milestone })),
  ].sort((a, b) => a.sort - b.sort);

  for (const entry of entries) {
    if (entry.milestone) {
      listHost.append(
        el(
          'div',
          { class: 'phase reveal' },
          el('div', null, el('div', { class: 'phase__head' }, el('h3', { class: 'phase__title', text: entry.milestone.title }), el('span', { class: 'phase__dates', text: entry.milestone.label || monthYear(parseYm(entry.milestone.date)) })))
        )
      );
      continue;
    }
    const phase = entry.phase;
    const courses = (phase.courses || []).filter((course) => !isTodo(course.name));
    const hasCodes = courses.some((course) => course.code);
    listHost.append(
      el(
        'div',
        { class: 'phase reveal' },
        el(
          'div',
          null,
          el(
            'div',
            { class: 'phase__head' },
            el('h3', { class: 'phase__title', text: phase.title }),
            phase.status ? badge(phase.status) : null,
            el('span', { class: 'phase__dates', text: `${monthYear(parseYm(phase.start))} to ${monthYear(parseYm(phase.end))}` })
          ),
          isTodo(phase.summary) ? null : el('p', { class: 'phase__summary', text: phase.summary })
        ),
        courses.length
          ? el(
              'ul',
              { class: `course-list${hasCodes ? '' : ' course-list--plain'}`, 'aria-label': `${phase.title} courses` },
              courses.map((course) => el('li', null, hasCodes ? el('span', { class: 'code', text: course.code }) : null, el('span', { text: course.name })))
            )
          : null
      )
    );
  }

  const certLine = $('#journey-certs');
  const certNames = (site.certifications?.items || []).filter((item) => !isTodo(item.name) && slug(item.status) !== 'earned').map((item) => item.name);
  if (certLine && certNames.length) {
    certLine.hidden = false;
    certLine.append(`Certifications planned along the way: ${certNames.join(', ')}. `, el('a', { class: 'text-link', href: '#certifications', text: 'See the certification plan' }));
  }
}

function renderCertifications(site) {
  const host = $('#cert-list');
  if (!host) return;
  const items = (site.certifications?.items || []).filter((item) => !isTodo(item.name));
  if (!items.length) {
    host.closest('section').hidden = true;
    return;
  }
  for (const item of items) {
    const details = safeUrl(item.url);
    const credential = safeUrl(item.credential_url);
    const progress = !credential && item.progress && filled((item.progress.items || []).map((entry) => entry.title)).length ? item.progress : null;
    host.append(
      el(
        'article',
        { class: `cert reveal${progress ? ' cert--progress' : ''}` },
        el('div', { class: 'cert__top' }, el('span', { text: item.issuer || '' }), badge(item.status || 'Planned')),
        el('h3', { class: 'cert__name', text: item.name }),
        isTodo(item.note) ? null : el('p', { class: 'cert__note', text: item.note }),
        isTodo(item.date) ? null : el('p', { class: 'cert__note', text: item.date }),
        el(
          'div',
          { class: 'cert__links' },
          credential ? externalLink(credential, 'View credential', 'text-link', item.name) : null,
          details ? externalLink(details, isTodo(item.url_label) ? (credential ? 'About this certification' : 'Exam details') : item.url_label, 'text-link', item.name) : null
        ),
        progress ? certProgress(progress, item.name) : null
      )
    );
  }
}

/** One trophy or badge: Microsoft Learn image (with a check-mark fallback), title and date. */
function achievement(entry, className) {
  const date = parseYm(entry.date);
  const src = safeUrl(entry.image, { httpsOnly: true }) || safeUrl(entry.image);
  const art = el('span', { class: `${className}__art` });
  if (src) {
    const img = el('img', { src, alt: '', width: 96, height: 96, loading: 'lazy', decoding: 'async', referrerpolicy: 'no-referrer' });
    img.addEventListener('error', () => art.replaceChildren(icon('check')), { once: true });
    art.append(img);
  } else {
    art.append(icon('check'));
  }
  return el(
    'li',
    { class: className },
    art,
    el('span', { class: `${className}__name`, text: entry.title }),
    date ? el('time', { class: `${className}__date`, datetime: entry.date, text: `${MONTHS[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}` }) : null
  );
}

/** A verified badge already earned on the way to the exam (for example a Credly training badge). */
function earnedBadge(badgeInfo) {
  if (!badgeInfo || isTodo(badgeInfo.title)) return null;
  const image = safeUrl(badgeInfo.image, { httpsOnly: true });
  const link = safeUrl(badgeInfo.url, { httpsOnly: true });
  const date = parseYm(badgeInfo.date);
  const art = el('span', { class: 'earned-badge__art' }, icon('check'));
  if (image) {
    const img = el('img', { src: image, alt: `${badgeInfo.title} badge`, width: 112, height: 112, loading: 'lazy', decoding: 'async', referrerpolicy: 'no-referrer' });
    img.addEventListener('error', () => art.replaceChildren(icon('check')), { once: true });
    art.replaceChildren(img);
  }
  const skills = filled(badgeInfo.skills);
  return el(
    'div',
    { class: 'earned-badge' },
    art,
    el(
      'div',
      { class: 'earned-badge__body' },
      el('span', { class: 'badge', 'data-status': 'earned', text: 'Badge earned' }),
      el('h5', { class: 'earned-badge__title', text: badgeInfo.title }),
      el('p', { class: 'earned-badge__meta', text: [badgeInfo.issuer, date ? longDate(date) : ''].filter((part) => !isTodo(part)).join(' · ') }),
      skills.length ? el('ul', { class: 'tag-list earned-badge__skills', 'aria-label': 'Skills' }, skills.map((skill) => el('li', { class: 'tag', text: skill }))) : null,
      link ? externalLink(link, isTodo(badgeInfo.url_label) ? 'Verify badge' : badgeInfo.url_label, 'text-link', badgeInfo.title) : null
    )
  );
}

/** Training finished before an exam: stats, trophies, badges and a transcript request button. */
function certProgress(progress, certName) {
  const trophies = (progress.items || []).filter((entry) => !isTodo(entry.title));
  const badges = (progress.badges || []).filter((entry) => !isTodo(entry.title));
  const stats = (progress.stats || []).filter((stat) => !isTodo(stat.value) && !isTodo(stat.label));
  const request = isTodo(progress.request_label)
    ? null
    : el('a', { class: 'btn btn--primary btn--small', href: '#contact' }, icon('file'), progress.request_label);
  // Fill the contact form with a ready-made request, then move the visitor there.
  request?.addEventListener('click', () => {
    const message = $('#cf-message');
    if (message && !message.value.trim() && !isTodo(progress.request_message)) message.value = progress.request_message;
    window.setTimeout(() => {
      const name = $('#cf-name');
      if (name) name.focus({ preventScroll: true });
    }, prefersReducedMotion() ? 0 : 600);
  });

  let badgePanel = null;
  if (badges.length) {
    const grid = el('ul', { class: 'cert-badges__grid', 'aria-label': `Module badges for ${certName}` }, badges.map((entry) => achievement(entry, 'badge-card')));
    [...grid.children].forEach((child, i) => child.style.setProperty('--i', String(i)));
    badgePanel = el(
      'details',
      { class: 'cert-badges' },
      el('summary', null, el('span', { text: `Show all ${badges.length} ${isTodo(progress.badges_label) ? 'module badges' : progress.badges_label.toLowerCase()}` }), icon('arrow-right')),
      grid
    );
  }

  return el(
    'div',
    { class: 'cert-progress' },
    el('h4', { class: 'cert-progress__title', text: isTodo(progress.title) ? 'Training progress' : progress.title }),
    isTodo(progress.summary) ? null : el('p', { class: 'cert-progress__summary', text: progress.summary }),
    earnedBadge(progress.earned_badge),
    stats.length ? el('dl', { class: 'cert-progress__stats' }, stats.map((stat) => el('div', null, el('dt', { text: stat.label }), el('dd', { text: stat.value })))) : null,
    trophies.length ? el('h5', { class: 'cert-progress__sub', text: isTodo(progress.items_label) ? 'Learning paths' : progress.items_label }) : null,
    trophies.length && progress.items_style === 'list'
      ? el(
          'ol',
          { class: 'module-list', 'aria-label': `${isTodo(progress.items_label) ? 'Modules' : progress.items_label} completed` },
          trophies.map((entry, i) => el('li', null, el('span', { class: 'module-list__check' }, icon('check')), el('span', { class: 'module-list__num', text: `Module ${i + 1}` }), el('span', { text: entry.title })))
        )
      : null,
    trophies.length && progress.items_style === 'groups'
      ? el(
          'ol',
          { class: 'lesson-groups', 'aria-label': `${isTodo(progress.items_label) ? 'Sections' : progress.items_label} completed` },
          trophies.map((entry, i) => {
            const lessons = (entry.lessons || []).filter((lesson) => !isTodo(lesson));
            const node = el(
              'li',
              { class: 'lesson-group' },
              el(
                'details',
                null,
                el(
                  'summary',
                  null,
                  el('span', { class: 'module-list__check' }, icon('check')),
                  el('span', { class: 'lesson-group__text' }, el('span', { class: 'lesson-group__title', text: entry.title }), el('span', { class: 'lesson-group__count', text: `Section ${i + 1} · ${lessons.length} ${lessons.length === 1 ? 'lesson' : 'lessons'}` })),
                  icon('arrow-right')
                ),
                el('ul', { class: 'lesson-group__list' }, lessons.map((lesson) => el('li', { text: lesson })))
              )
            );
            node.style.setProperty('--i', String(i));
            return node;
          })
        )
      : null,
    trophies.length && progress.items_style !== 'list' && progress.items_style !== 'groups'
      ? el('ol', { class: 'trophy-grid', 'aria-label': `Learning paths completed for ${certName}` }, trophies.map((entry) => achievement(entry, 'trophy')))
      : null,
    badgePanel,
    request ? el('div', { class: 'cert-progress__foot' }, el('p', { text: isTodo(progress.request_note) ? 'Full transcript available on request.' : progress.request_note }), request) : null
  );
}

/* Notes: a tiny, safe Markdown reader -------------------------------------- */

const INLINE_PATTERN = '(`[^`]+`)|(\\*\\*[^*]+\\*\\*)|(\\*[^*\\s][^*]*\\*)|(\\[[^\\]]+\\]\\([^)\\s]+\\))';

function appendInline(parent, text) {
  const pattern = new RegExp(INLINE_PATTERN, 'g');
  let last = 0;
  let match;
  while ((match = pattern.exec(text))) {
    if (match.index > last) parent.append(text.slice(last, match.index));
    const token = match[0];
    if (match[1]) parent.append(el('code', { text: token.slice(1, -1) }));
    else if (match[2]) parent.append(el('strong', { text: token.slice(2, -2) }));
    else if (match[3]) parent.append(el('em', { text: token.slice(1, -1) }));
    else {
      const parts = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(token);
      const href = parts ? safeUrl(parts[2]) : '';
      if (href) {
        const external = /^https?:/i.test(href);
        parent.append(el('a', { href, target: external ? '_blank' : null, rel: external ? 'noopener noreferrer' : null, text: parts[1] }));
      } else {
        parent.append(parts ? parts[1] : token);
      }
    }
    last = match.index + token.length;
  }
  if (last < text.length) parent.append(text.slice(last));
}

/** Supports headings, paragraphs, lists, quotes, code blocks, bold, italic, code and links. */
function renderMarkdown(source) {
  const fragment = document.createDocumentFragment();
  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  const isBullet = (line) => /^\s*[-*]\s+/.test(line);
  const isNumbered = (line) => /^\s*\d+[.)]\s+/.test(line);
  const startsBlock = (line) => /^(#{1,4}\s|>|```)/.test(line) || isBullet(line) || isNumbered(line);
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i += 1;
      continue;
    }
    if (line.startsWith('```')) {
      const code = [];
      i += 1;
      while (i < lines.length && !lines[i].startsWith('```')) code.push(lines[i++]);
      i += 1;
      fragment.append(el('pre', { tabindex: '0' }, el('code', { text: code.join('\n') })));
      continue;
    }
    const heading = /^(#{1,4})\s+(.*)$/.exec(line);
    if (heading) {
      const node = el(`h${heading[1].length}`);
      appendInline(node, heading[2].trim());
      fragment.append(node);
      i += 1;
      continue;
    }
    if (line.startsWith('>')) {
      const quote = [];
      while (i < lines.length && lines[i].startsWith('>')) quote.push(lines[i++].replace(/^>\s?/, ''));
      const paragraph = el('p');
      appendInline(paragraph, quote.join(' '));
      fragment.append(el('blockquote', null, paragraph));
      continue;
    }
    if (isBullet(line) || isNumbered(line)) {
      const numbered = isNumbered(line);
      const list = el(numbered ? 'ol' : 'ul');
      const test = numbered ? isNumbered : isBullet;
      while (i < lines.length && test(lines[i])) {
        const item = el('li');
        appendInline(item, lines[i].replace(numbered ? /^\s*\d+[.)]\s+/ : /^\s*[-*]\s+/, ''));
        list.append(item);
        i += 1;
      }
      fragment.append(list);
      continue;
    }
    const paragraphLines = [];
    while (i < lines.length && lines[i].trim() && !startsBlock(lines[i])) paragraphLines.push(lines[i++].trim());
    const paragraph = el('p');
    appendInline(paragraph, paragraphLines.join(' '));
    fragment.append(paragraph);
  }
  return fragment;
}

function renderNotes(site) {
  const host = $('#note-list');
  const dialog = $('#note-dialog');
  const section = $('#notes');
  if (!host || !dialog || !section) return;

  const notes = (site.notes?.items || []).filter((note) => note.published === true && !isTodo(note.title) && safeUrl(note.file));
  if (!notes.length) return; // the section stays hidden
  section.hidden = false;

  const body = $('#note-dialog-body');
  const label = $('#note-dialog-label');
  const cache = new Map();
  let opener = null;

  const formatted = (note) => {
    const date = parseYm(note.date);
    return date ? longDate(date) : '';
  };

  async function open(note, trigger) {
    opener = trigger || null;
    label.textContent = formatted(note) || 'Note';
    body.replaceChildren(el('p', { text: 'Loading…' }));
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
    window.history.replaceState(null, '', `#note/${encodeURIComponent(note.slug)}`);
    try {
      if (!cache.has(note.slug)) {
        const response = await fetch(safeUrl(note.file), { cache: 'no-cache' });
        if (!response.ok) throw new Error(String(response.status));
        cache.set(note.slug, await response.text());
      }
      body.replaceChildren(renderMarkdown(cache.get(note.slug)));
      body.scrollTop = 0;
    } catch (error) {
      body.replaceChildren(el('p', { text: 'This note could not be loaded. Please try again later.' }));
    }
  }

  dialog.addEventListener('close', () => {
    window.history.replaceState(null, '', '#notes');
    if (opener) opener.focus();
  });
  $('#note-dialog-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close(); // click on the backdrop
  });

  for (const note of notes) {
    const button = el(
      'button',
      { class: 'note-item reveal', type: 'button', 'aria-haspopup': 'dialog' },
      el('span', { class: 'note-item__date', text: formatted(note) }),
      el('span', { class: 'note-item__title', text: note.title }),
      isTodo(note.summary) ? null : el('span', { class: 'note-item__summary', text: note.summary })
    );
    button.addEventListener('click', () => open(note, button));
    host.append(button);
  }

  const wanted = /^#note\/(.+)$/.exec(window.location.hash);
  if (wanted) {
    const note = notes.find((item) => item.slug === decodeURIComponent(wanted[1]));
    if (note) {
      section.scrollIntoView();
      open(note, null);
    }
  }
}

/* Contact ------------------------------------------------------------------ */

const shortUrl = (url) => url.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '');

function renderContact(site, projects) {
  const host = $('#contact-links');
  const links = site.links || {};
  const email = isTodo(links.email) ? '' : links.email.trim();

  if (host) {
    const row = (label, ...value) => el('div', { class: 'contact-row' }, el('span', { class: 'contact-row__label', text: label }), el('span', { class: 'contact-row__value' }, ...value));

    if (email) {
      const copy = el('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Copy email address' }, icon('copy'));
      copy.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(email);
          toast('Email address copied');
        } catch (error) {
          toast('Copy is not available here. Please select the address instead.');
        }
      });
      host.append(row('Email', el('a', { href: `mailto:${email}`, text: email }), copy));
    }

    const profiles = [
      ['LinkedIn', links.linkedin],
      ['GitHub', links.github],
      ['Tableau Public', links.tableau_public],
    ];
    for (const [label, url] of profiles) {
      const href = safeUrl(url, { httpsOnly: true });
      if (!href) continue;
      host.append(row(label, el('a', { href, target: '_blank', rel: 'noopener noreferrer' }, shortUrl(href), el('span', { class: 'sr-only', text: ' (opens in a new tab)' }))));
    }

    const resume = safeUrl(site.person?.resume);
    if (resume) host.append(row('Resume', el('a', { href: resume, 'data-resume': true, download: true, text: 'Download PDF' })));
  }

  const form = $('#contact-form');
  const status = $('#form-status');
  if (!form || !status) return;

  // Arriving from a project's "Ask about this project" button: fill in the question.
  const params = new URLSearchParams(window.location.search);
  const about = projects.find((project) => project.id === params.get('about'));
  const message = $('#cf-message');
  if (about && message && !message.value) {
    message.value = isTodo(about.request?.message) ? `Hi ${site.person?.first_name || ''}, I'd like to know more about your ${about.title} project.`.replace('Hi ,', 'Hi,') : about.request.message;
    params.delete('about');
    const query = params.toString();
    window.history.replaceState(null, '', `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`);
    window.setTimeout(() => $('#cf-name')?.focus({ preventScroll: true }), 400);
  }

  const formspreeId = /^[a-z0-9]+$/i.test(site.site?.formspree_id || '') ? site.site.formspree_id : '';
  const setStatus = (state, ...content) => {
    status.dataset.state = state;
    status.replaceChildren(...content);
  };

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = new FormData(form);
    if (data.get('_gotcha')) return; // filled in by a bot

    const name = String(data.get('name') || '').trim();
    const from = String(data.get('email') || '').trim();
    const message = String(data.get('message') || '').trim();
    const button = form.querySelector('button[type="submit"]');

    if (formspreeId) {
      button.disabled = true;
      setStatus('sending', 'Sending…');
      try {
        const response = await fetch(`https://formspree.io/f/${formspreeId}`, { method: 'POST', body: data, headers: { Accept: 'application/json' } });
        if (!response.ok) throw new Error(String(response.status));
        form.reset();
        setStatus('success', 'Message sent. Thank you, I will reply soon.');
        toast('Message sent');
      } catch (error) {
        setStatus('error', 'The message could not be sent. Please try again, or use one of the links on this page.');
      } finally {
        button.disabled = false;
      }
      return;
    }

    if (email) {
      const subject = encodeURIComponent(`Portfolio message from ${name}`);
      const body = encodeURIComponent(`${message}\n\nFrom: ${name} (${from})`);
      window.location.href = `mailto:${email}?subject=${subject}&body=${body}`;
      setStatus('success', 'Opening your email app to send the message.');
      return;
    }

    const linkedin = safeUrl(links.linkedin, { httpsOnly: true });
    setStatus(
      'error',
      'This form is not connected yet. ',
      linkedin ? el('a', { class: 'text-link', href: linkedin, target: '_blank', rel: 'noopener noreferrer', text: 'Please message me on LinkedIn instead.' }) : 'Please use one of the links on this page.'
    );
  });
}

/* Search-engine data, navigation highlight, hero background ---------------- */

function injectPersonSchema(site, projects) {
  const base = safeUrl(site.site?.url, { httpsOnly: true });
  const links = site.links || {};
  const education = site.education || {};
  const photo = safeUrl(site.person?.photo);
  const data = {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: site.person?.name,
    description: site.person?.headline,
    url: base || undefined,
    image: photo && base ? new URL(photo, base).href : undefined,
    email: isTodo(links.email) ? undefined : `mailto:${links.email.trim()}`,
    address: isTodo(site.person?.location) ? undefined : { '@type': 'PostalAddress', addressLocality: site.person.location, addressRegion: 'ON', addressCountry: 'CA' },
    alumniOf: education.school ? { '@type': 'CollegeOrUniversity', name: education.school } : undefined,
    knowsAbout: [...new Set(projects.flatMap((project) => project.tools || []))],
    seeks: isTodo(site.availability?.summary) ? undefined : { '@type': 'Demand', name: site.availability.summary },
    sameAs: [links.linkedin, links.github, links.tableau_public].map((url) => safeUrl(url, { httpsOnly: true })).filter(Boolean),
  };
  const script = document.createElement('script');
  script.type = 'application/ld+json';
  script.textContent = JSON.stringify(data);
  document.head.append(script);
}

function initNavSpy() {
  const links = $$('#nav-links a[href^="#"]');
  if (!links.length || !('IntersectionObserver' in window)) return;
  // Sections without their own menu item light up the nearest one.
  const owner = { top: '', about: 'about', recruiters: 'about', skills: 'skills', featured: 'projects', projects: 'projects', process: 'projects', journey: 'journey', certifications: 'certifications', notes: 'certifications', contact: 'contact' };
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const active = owner[entry.target.id];
        links.forEach((link) => {
          if (link.getAttribute('href') === `#${active}`) link.setAttribute('aria-current', 'true');
          else link.removeAttribute('aria-current');
        });
      }
    },
    { rootMargin: '-35% 0px -60% 0px' }
  );
  Object.keys(owner).forEach((id) => {
    const section = document.getElementById(id);
    if (section) observer.observe(section);
  });
}

/**
 * Page background: a slow "living chart" behind the whole home page.
 * Soft colour glows, two faint trend lines and a few small analyst charts
 * (donut, pie, bars, sparkline, scatter, gauge) kept to the page edges. Shapes
 * drift past as the page scrolls. It pauses in background tabs, caps at about 30 frames a
 * second, and draws one still frame for visitors who prefer reduced motion.
 */
function initBackground() {
  const canvas = $('#bg-canvas');
  if (!canvas || !canvas.getContext) return;
  const ctx = canvas.getContext('2d');
  const reduced = prefersReducedMotion();
  // Project pages get a quieter version, so the case study stays the focus.
  const quiet = canvas.classList.contains('bg-canvas--quiet');
  const lineSpecs = [
    { token: '--series-1', base: 0.42, amp: 0.05, speed: 1, phase: 0.4, width: 1.6, alpha: 0.3, rise: 0.12 },
    { token: '--series-2', base: 0.74, amp: 0.05, speed: 0.7, phase: 2.6, width: 1.6, alpha: 0.28, rise: 0.14 },
  ]
  // The colour glows now come from the CSS aurora layer behind the canvas.
  const glowSpecs = []
  const pointTokens = ['--series-1', '--series-2', '--violet', '--brand-2', '--slate', '--amber', '--hot', '--brand'];
  let width = 0;
  let height = 0;
  let colors = {};
  let frame = 0;
  let last = 0;

  // Floating chart shapes: the everyday visuals of an analyst's job.
  // x and y are fractions of the screen; y is spread over 2 screens so shapes
  // pass by as the page scrolls.
  const GLYPH_LAYOUT = [
    ['donut', 0.92, 0.2, 110], ['bars', 0.05, 0.62, 90], ['line', 0.91, 0.78, 130], ['scatter', 0.06, 1.15, 100],
    ['pie', 0.93, 1.4, 90], ['gauge', 0.06, 1.7, 96], ['bars', 0.92, 1.95, 90], ['line', 0.07, 0.1, 120],
  ]
  let glyphs = [];
  const makeGlyphs = () => {
    const small = width < 720;
    // Small screens have no side margins: fewer, smaller shapes tucked to the right edge.
    const layout = small ? GLYPH_LAYOUT.filter((_, i) => i % 2 === 0).map(([type, , y, size]) => [type, 0.9, y, size]) : GLYPH_LAYOUT;
    glyphs = layout.map(([type, x, y, size], i) => ({ type, x, y, size: size * (small ? 0.6 : 1), phase: i * 1.37, float: 0.6 + (i % 3) * 0.25 }));
  };

  const readColors = () => {
    const styles = getComputedStyle(document.documentElement);
    const tokens = new Set([...lineSpecs.map((l) => l.token), ...glowSpecs.map((g) => g.token), ...pointTokens]);
    colors = {};
    tokens.forEach((token) => (colors[token] = styles.getPropertyValue(token).trim() || '#888'));
  };


  const resize = () => {
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    makeGlyphs();
  };

  const hexA = (hex, alpha) => {
    const h = hex.replace('#', '');
    if (h.length !== 6) return hex;
    const n = parseInt(h, 16);
    return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
  };

  const wave = (t, speed, phase) => 0.5 + 0.5 * Math.sin(t * speed + phase);

  const drawGlyph = (g, t, cx, cy) => {
    const r = g.size / 2;
    const c1 = colors['--series-1'];
    const c2 = colors['--series-2'];
    const c3 = colors['--amber'];
    const c4 = colors['--violet'];
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (g.type === 'donut' || g.type === 'pie') {
      // segments that breathe and slowly rotate
      const a = 0.32 + 0.14 * wave(t, 0.5, g.phase);
      const b = 0.26 + 0.1 * wave(t, 0.4, g.phase + 2);
      const parts = [a, b, 0.2, 1 - a - b - 0.2];
      const cols = [c1, c2, c3, c4];
      let start = t * 0.15 + g.phase;
      parts.forEach((part, i) => {
        const end = start + part * Math.PI * 2;
        ctx.beginPath();
        if (g.type === 'pie') {
          ctx.moveTo(cx, cy);
          ctx.arc(cx, cy, r, start + 0.03, end - 0.03);
          ctx.closePath();
          ctx.fillStyle = cols[i];
          ctx.fill();
        } else {
          ctx.arc(cx, cy, r * 0.78, start + 0.05, end - 0.05);
          ctx.lineWidth = r * 0.34;
          ctx.lineCap = 'butt';
          ctx.strokeStyle = cols[i];
          ctx.stroke();
        }
        start = end;
      });
      return;
    }
    if (g.type === 'bars') {
      // bars that grow and settle, with a baseline
      const n = 5;
      const bw = (g.size / n) * 0.62;
      const gap = (g.size / n) * 0.38;
      const base = cy + r;
      ctx.fillStyle = c1;
      for (let i = 0; i < n; i++) {
        const h = g.size * (0.25 + 0.65 * wave(t, 0.6 + i * 0.07, g.phase + i * 0.9));
        const x = cx - r + i * (bw + gap);
        ctx.fillStyle = i === n - 1 ? c2 : c1;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(x, base - h, bw, h, [4, 4, 0, 0]);
        else ctx.rect(x, base - h, bw, h);
        ctx.fill();
      }
      ctx.beginPath();
      ctx.moveTo(cx - r - 4, base);
      ctx.lineTo(cx + r + 4, base);
      ctx.lineWidth = 2;
      ctx.strokeStyle = colors['--slate'];
      ctx.stroke();
      return;
    }
    if (g.type === 'line') {
      // a sparkline that draws itself, with a soft area and a dashed trend line
      const progress = ((t * 0.12 + g.phase) % 1.25) / 1;
      const shown = Math.min(1, progress);
      const pts = [];
      for (let i = 0; i <= 12; i++) {
        const x = i / 12;
        const y = 0.75 - x * 0.5 + 0.12 * Math.sin(i * 1.7 + g.phase) + 0.06 * Math.sin(i * 3.1);
        pts.push([cx - r + x * g.size, cy - r + y * g.size * 0.7]);
      }
      const upto = Math.max(1, Math.floor(shown * 12));
      ctx.beginPath();
      ctx.moveTo(pts[0][0], cy + r * 0.45);
      for (let i = 0; i <= upto; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.lineTo(pts[upto][0], cy + r * 0.45);
      ctx.closePath();
      ctx.fillStyle = hexA(c2, 0.22);
      ctx.fill();
      ctx.beginPath();
      for (let i = 0; i <= upto; i++) (i ? ctx.lineTo : ctx.moveTo).call(ctx, pts[i][0], pts[i][1]);
      ctx.lineWidth = 3;
      ctx.strokeStyle = c2;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(pts[upto][0], pts[upto][1], 4.5, 0, Math.PI * 2);
      ctx.fillStyle = c2;
      ctx.fill();
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1] + 4);
      ctx.lineTo(pts[12][0], pts[12][1] - 4);
      ctx.lineWidth = 2;
      ctx.strokeStyle = c1;
      ctx.stroke();
      ctx.setLineDash([]);
      return;
    }
    if (g.type === 'scatter') {
      // points jitter around a regression line
      ctx.beginPath();
      ctx.moveTo(cx - r, cy + r * 0.7);
      ctx.lineTo(cx + r, cy - r * 0.7);
      ctx.setLineDash([5, 6]);
      ctx.lineWidth = 2;
      ctx.strokeStyle = colors['--brand'];
      ctx.stroke();
      ctx.setLineDash([]);
      for (let i = 0; i < 11; i++) {
        const x = (i / 10) * 2 - 1;
        const jitter = Math.sin(i * 2.3 + g.phase) * 0.28 + Math.sin(t * 0.8 + i) * 0.06;
        const px = cx + x * r;
        const py = cy - x * r * 0.7 + jitter * r;
        ctx.beginPath();
        ctx.arc(px, py, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = i % 3 === 0 ? c2 : c1;
        ctx.fill();
      }
      return;
    }
    if (g.type === 'gauge') {
      // a KPI gauge that fills towards its target
      const value = 0.35 + 0.5 * wave(t, 0.35, g.phase);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(cx, cy + r * 0.3, r * 0.85, Math.PI, Math.PI * 2);
      ctx.lineWidth = r * 0.22;
      ctx.strokeStyle = hexA(colors['--hot'], 0.6);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy + r * 0.3, r * 0.85, Math.PI, Math.PI * (1 + value));
      ctx.strokeStyle = c3;
      ctx.stroke();
      const ang = Math.PI * (1 + value);
      ctx.beginPath();
      ctx.moveTo(cx, cy + r * 0.3);
      ctx.lineTo(cx + Math.cos(ang) * r * 0.6, cy + r * 0.3 + Math.sin(ang) * r * 0.6);
      ctx.lineWidth = 3;
      ctx.strokeStyle = colors['--brand'];
      ctx.stroke();
    }
  };

  const draw = (time) => {
    const t = time / 1000;
    const scroll = window.scrollY || 0;
    const dark = document.documentElement.dataset.theme === 'dark';
    ctx.clearRect(0, 0, width, height);

    // 1. Soft colour glows
    glowSpecs.forEach((g, i) => {
      const cx = (g.x + Math.sin(t * 0.09 + i * 2) * g.sx) * width;
      const cy = (g.y + Math.cos(t * 0.07 + i) * g.sy) * height - (scroll * 0.05) % height;
      const r = g.r * Math.max(width, height);
      const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      grad.addColorStop(0, hexA(colors[g.token], g.alpha * (dark ? 0.85 : 0.75) * (quiet ? 0.6 : 1)));
      grad.addColorStop(1, hexA(colors[g.token], 0));
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);
    });

    // 2. Flowing trend lines, drifting slowly with the scroll position
    const shift = (scroll * 0.12) % (height * 0.4);
    lineSpecs.forEach((line, index) => {
      const yAt = (x) => {
        const drift = t * 0.06 * line.speed;
        const wave = Math.sin(x * 3.6 + line.phase + drift * 6) * 0.55 + Math.sin(x * 8.5 + line.phase * 1.7 - drift * 8) * 0.2 + Math.sin(x * 1.8 + drift * 3) * 0.3;
        return ((line.base + line.amp * wave - x * line.rise) * height - shift + height) % (height * 1.15) - height * 0.05;
      };
      ctx.beginPath();
      let prev = null;
      for (let px = -10; px <= width + 10; px += 8) {
        const y = yAt(px / width);
        // Where the line wraps from the bottom of the screen to the top, start a new segment.
        if (prev === null || Math.abs(y - prev) > height * 0.3) ctx.moveTo(px, y);
        else ctx.lineTo(px, y);
        prev = y;
      }
      ctx.globalAlpha = line.alpha * (dark ? 0.8 : 1);
      ctx.lineWidth = line.width;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = colors[line.token];
      ctx.stroke();
      // a marker that travels along the line
      if (index > 0) return;
      const mx = ((t * 0.03 * line.speed) % 1) * width;
      const my = yAt(mx / width);
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.arc(mx, my, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = colors[line.token];
      ctx.fill();
    });

    // 3. Floating chart shapes, passing by as the page scrolls
    const span = height * 2.1;
    glyphs.forEach((g) => {
      const raw = g.y * height - scroll * (0.25 + g.float * 0.15) + Math.sin(t * 0.25 + g.phase) * 10;
      const cy = (((raw + g.size) % span) + span) % span - g.size;
      if (cy < -g.size || cy > height + g.size) return;
      const cx = g.x * width + Math.cos(t * 0.2 + g.phase) * 8;
      ctx.globalAlpha = (dark ? 0.3 : 0.24) * (width < 720 ? 0.7 : 1) * (quiet ? 0.6 : 1);
      drawGlyph(g, reduced ? 2 : t, cx, cy);
    });
    ctx.globalAlpha = 1;

    ctx.globalAlpha = 1;
  };

  const loop = (time) => {
    frame = 0;
    if (document.hidden) return;
    if (time - last > 32) {
      last = time;
      draw(time);
    }
    frame = window.requestAnimationFrame(loop);
  };
  const start = () => {
    if (reduced) draw(0);
    else if (!frame) frame = window.requestAnimationFrame(loop);
  };

  readColors();
  resize();
  start();
  canvas.classList.add('is-ready');

  window.addEventListener('resize', () => {
    resize();
    if (reduced) draw(0);
  });
  if (reduced) window.addEventListener('scroll', () => draw(0), { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) start();
  });
  document.addEventListener('themechange', () => {
    readColors();
    if (reduced) draw(0);
  });
}

/* Start-up ----------------------------------------------------------------- */

function showLoadError(error) {
  const main = $('#main');
  if (!main) return;
  const local = window.location.protocol === 'file:';
  const box = el(
    'div',
    { class: 'wrap' },
    el(
      'div',
      { class: 'load-error', role: 'alert' },
      el('h2', { text: local ? 'Open this site through a local server' : 'The site data could not be loaded' }),
      el('p', {
        text: local
          ? 'Browsers block data files when a page is opened by double-clicking it. In the site folder, run "python -m http.server" and visit http://localhost:8000, or use the Live Server extension in VS Code. The README has the steps.'
          : 'Check that data/site.json and data/projects.json exist and are valid JSON. A missing comma or quote is the usual cause. You can paste the file into jsonlint.com to find the line.',
      }),
      el('p', { class: 'code', text: String(error && error.message ? error.message : error) })
    )
  );
  main.replaceChildren(box);
}

/**
 * Hero dashboard: a small "live" panel built from the portfolio's own data.
 * KPI tiles count up, the revenue line (from the FreshMart project) draws
 * itself, and the donut and bars grow in. It tilts gently with the pointer.
 */
function renderHeroDashboard(site, projects) {
  const host = $('#hero-dash');
  if (!host) return;
  const NS = 'http://www.w3.org/2000/svg';
  const completed = projects.filter((p) => p.status === 'Completed');
  const status = { Completed: 0, 'In progress': 0, Planned: 0 };
  projects.forEach((p) => (status[p.status] = (status[p.status] || 0) + 1));
  const toolCount = {};
  completed.forEach((p) => (p.tools || []).forEach((t) => (toolCount[t] = (toolCount[t] || 0) + 1)));
  const tools = Object.entries(toolCount).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const certs = ((site.certifications || {}).items || []).filter((c) => c.status !== 'Planned').length;
  const source = projects.find((p) => p.id === 'freshmart-predictive-analytics');
  const revenue = source?.charts?.[0]?.series?.[0]?.values || [];

  const kpi = (value, label, suffix = '') => {
    const num = el('span', { class: 'dash__kpi-value', 'data-count': String(value), text: '0' });
    return el('div', { class: 'dash__kpi' }, el('span', { class: 'dash__kpi-row' }, num, suffix ? el('span', { class: 'dash__kpi-suffix', text: suffix }) : null), el('span', { class: 'dash__kpi-label', text: label }));
  };

  // Line chart of real monthly revenue
  const W = 320, H = 110, pad = 6;
  const min = Math.min(...revenue), max = Math.max(...revenue);
  const pts = revenue.map((v, i) => [pad + (i / Math.max(1, revenue.length - 1)) * (W - pad * 2), H - pad - ((v - min) / (max - min || 1)) * (H - pad * 2 - 10)]);
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('');
  const area = pts.length ? `${line}L${pts[pts.length - 1][0].toFixed(1)} ${H}L${pts[0][0].toFixed(1)} ${H}Z` : '';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.setAttribute('class', 'dash__line');
  svg.setAttribute('aria-hidden', 'true');
  const last = pts[pts.length - 1] || [0, 0];
  svg.innerHTML = `<defs><linearGradient id="dashFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--hot)" stop-opacity="0.35"/><stop offset="1" stop-color="var(--hot)" stop-opacity="0"/></linearGradient></defs>
    <path class="dash__area" d="${area}" fill="url(#dashFill)"/>
    <path class="dash__path" d="${line}" pathLength="1"/>
    <circle class="dash__end" cx="${last[0]}" cy="${last[1]}" r="4"/>
    <circle class="dash__end-ring" cx="${last[0]}" cy="${last[1]}" r="4"/>`;

  // Donut of projects by status
  const total = Object.values(status).reduce((a, b) => a + b, 0) || 1;
  const donut = document.createElementNS(NS, 'svg');
  donut.setAttribute('viewBox', '0 0 100 100');
  donut.setAttribute('class', 'dash__donut');
  donut.setAttribute('aria-hidden', 'true');
  let offset = 0;
  const segs = [['Completed', 'var(--hot)'], ['In progress', 'var(--brand)'], ['Planned', 'var(--line-strong)']];
  donut.innerHTML = segs
    .map(([key, color], i) => {
      const share = (status[key] || 0) / total;
      const seg = `<circle class="dash__seg" style="--d:${i * 0.15}s;--dash:${Math.max(0, share * 100 - 1.5).toFixed(2)} 100" cx="50" cy="50" r="38" fill="none" stroke="${color}" stroke-width="12" pathLength="100" stroke-dashoffset="${(-offset * 100).toFixed(2)}" transform="rotate(-90 50 50)"/>`;
      offset += share;
      return seg;
    })
    .join('');
  const legend = el('ul', { class: 'dash__legend' }, segs.map(([key, color]) => {
    const dot = el('i');
    dot.style.background = color;
    return el('li', null, dot, `${key} `, el('b', { text: String(status[key] || 0) }));
  }));

  // Bars: completed projects per tool
  const topCount = tools.length ? tools[0][1] : 1;
  const bars = el('ul', { class: 'dash__bars' }, tools.map(([name, n], i) => {
    const bar = el('span', { class: 'dash__bar' });
    bar.style.setProperty('--h', `${Math.max(12, (n / topCount) * 100)}%`);
    bar.style.setProperty('--i', String(i));
    return el('li', null, bar, el('span', { class: 'dash__bar-label', text: name }));
  }));

  const card = el(
    'div',
    { class: 'dash' },
    el('div', { class: 'dash__top' }, el('span', { class: 'dash__dots', 'aria-hidden': 'true' }, el('i'), el('i'), el('i')), el('span', { class: 'dash__title', text: 'portfolio / overview' }), el('span', { class: 'dash__live' }, el('span', { class: 'pulse', 'aria-hidden': 'true' }), 'Live data')),
    el('div', { class: 'dash__kpis' }, kpi(completed.length, 'Projects completed'), kpi(Object.keys(toolCount).length, 'Tools used in projects'), kpi(certs, 'Certifications on track')),
    el('figure', { class: 'dash__panel dash__panel--wide' }, el('figcaption', { class: 'dash__cap' }, 'Monthly revenue, 24 months ', el('span', { text: 'FreshMart project' })), svg),
    el(
      'div',
      { class: 'dash__row' },
      el('figure', { class: 'dash__panel' }, el('figcaption', { class: 'dash__cap', text: 'Projects by status' }), el('div', { class: 'dash__donut-wrap' }, donut, legend)),
      el('figure', { class: 'dash__panel' }, el('figcaption', { class: 'dash__cap', text: 'Completed projects by tool' }), bars)
    )
  );
  host.replaceChildren(card);
  host.setAttribute('aria-label', `Portfolio at a glance: ${completed.length} projects completed, ${Object.keys(toolCount).length} tools used, ${certs} certifications on track.`);

  const start = () => {
    host.classList.add('is-in');
    host.querySelectorAll('[data-count]').forEach((node) => {
      const target = Number(node.dataset.count) || 0;
      if (prefersReducedMotion()) {
        node.textContent = String(target);
        return;
      }
      const t0 = performance.now();
      const step = (now) => {
        const k = Math.min(1, (now - t0) / 1200);
        node.textContent = String(Math.round(target * (1 - Math.pow(1 - k, 3))));
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  };
  window.setTimeout(start, prefersReducedMotion() ? 0 : 450);

  // Gentle 3D tilt that follows the pointer (fine pointers only)
  if (!prefersReducedMotion() && window.matchMedia('(pointer: fine)').matches) {
    const hero = host.closest('.hero') || document.body;
    hero.addEventListener('pointermove', (event) => {
      const r = host.getBoundingClientRect();
      const x = (event.clientX - (r.left + r.width / 2)) / r.width;
      const y = (event.clientY - (r.top + r.height / 2)) / r.height;
      card.style.setProperty('--rx', `${(-y * 6).toFixed(2)}deg`);
      card.style.setProperty('--ry', `${(x * 8).toFixed(2)}deg`);
    });
    hero.addEventListener('pointerleave', () => {
      card.style.setProperty('--rx', '0deg');
      card.style.setProperty('--ry', '0deg');
    });
  }
}

/** A soft glow that follows the pointer across cards. */
function initSpotlight() {
  if (!window.matchMedia('(pointer: fine)').matches) return;
  const selector = '.pcard, .feature, .cert, .skill-chip, .scard, .decision, .bring__item, .quickview, .case-highlight, .lesson-group details, .evm__tile';
  document.addEventListener('pointermove', (event) => {
    const target = event.target.closest?.(selector);
    if (!target) return;
    const r = target.getBoundingClientRect();
    target.style.setProperty('--mx', `${event.clientX - r.left}px`);
    target.style.setProperty('--my', `${event.clientY - r.top}px`);
  }, { passive: true });
}

/** A slow ribbon of tool names under the hero (decorative). */
function renderMarquee(site) {
  const host = $('#marquee');
  if (!host) return;
  const names = [];
  ((site.skills || {}).groups || []).forEach((g) => (g.tools || []).forEach((t) => names.push(t.name)));
  if (!names.length) return;
  const row = () => el('ul', { class: 'marquee__row' }, names.map((n) => el('li', null, el('span', { class: 'marquee__dot' }), n)));
  host.replaceChildren(el('div', { class: 'marquee__track' }, row(), row()));
}

/** The hero photo, shown only once person.photo is set in data/site.json. */
function renderHeroPhoto(site) {
  const src = safeUrl(site.person?.photo);
  const inner = $('#hero-inner');
  if (!src || !inner || $('.hero__photo', inner)) return;
  const img = el('img', { class: 'hero__photo', src, alt: site.person.photo_alt || site.person.name || '', width: 88, height: 88, decoding: 'async' });
  inner.prepend(el('div', { class: 'hero__photo-wrap' }, img));
}

function initHome(data) {
  const { site, projects } = data;
  renderHero(site);
  renderHeroPhoto(site);
  renderHeroDashboard(site, projects);
  renderMarquee(site);
  renderStats(site, projects);
  renderAbout(site);
  renderRecruiterFacts(site);
  renderFeatured(data);
  const grid = initProjectGrid(data);
  renderSkills(site, projects, grid);
  renderProcess(site, projects);
  renderJourney(site);
  renderCertifications(site);
  renderNotes(site);
  renderContact(site, projects);
  injectPersonSchema(site, projects);
  initNavSpy();

  // The page was empty when the browser first looked for the #anchor, so jump again now.
  const hash = window.location.hash;
  if (hash.length > 1 && !hash.startsWith('#note/')) {
    const target = document.getElementById(decodeURIComponent(hash.slice(1)));
    if (target) target.scrollIntoView({ behavior: 'instant', block: 'start' });
  }
}

/**
 * A small cursor (a dot and a trailing ring) on mouse devices. The ring grows
 * over anything clickable. Skipped for touch screens and reduced motion.
 */
function initCursor() {
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches || prefersReducedMotion()) return;
  const root = document.documentElement;
  const dot = el('div', { class: 'cursor cursor--dot', 'aria-hidden': 'true' });
  const ring = el('div', { class: 'cursor cursor--ring', 'aria-hidden': 'true' });
  document.body.append(ring, dot);
  root.classList.add('has-cursor');
  let x = -100;
  let y = -100;
  let rx = x;
  let ry = y;
  let shown = false;
  let raf = 0;
  const loop = () => {
    rx += (x - rx) * 0.2;
    ry += (y - ry) * 0.2;
    ring.style.transform = `translate3d(${rx.toFixed(1)}px, ${ry.toFixed(1)}px, 0)`;
    raf = Math.abs(x - rx) + Math.abs(y - ry) > 0.2 ? window.requestAnimationFrame(loop) : 0;
  };
  window.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse') return;
    x = event.clientX;
    y = event.clientY;
    dot.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    if (!shown) {
      shown = true;
      rx = x;
      ry = y;
      root.classList.add('cursor-on');
    }
    if (!raf) raf = window.requestAnimationFrame(loop);
  }, { passive: true });
  document.addEventListener('mouseleave', () => { shown = false; root.classList.remove('cursor-on'); });
  document.addEventListener('pointerover', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const text = target?.closest('input, textarea, select, [contenteditable="true"]');
    root.classList.toggle('cursor-text', Boolean(text));
    ring.classList.toggle('is-hover', Boolean(!text && target?.closest('a, button, [role="button"], label, summary, .pcard, .skill-chip')));
  });
  window.addEventListener('pointerdown', () => ring.classList.add('is-down'));
  window.addEventListener('pointerup', () => ring.classList.remove('is-down'));
}

/** Smooth, weighted scrolling (Lenis, stored with the site). Mouse devices only. */
function initSmoothScroll() {
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches || prefersReducedMotion()) return;
  const script = document.createElement('script');
  script.src = 'js/vendor/lenis.min.js?v=20261224g';
  script.async = true;
  script.onload = () => {
    if (typeof window.Lenis !== 'function') return;
    try {
      const header = document.getElementById('site-header');
      window.__lenis = new window.Lenis({
        autoRaf: true,
        lerp: 0.11,
        anchors: { offset: -((header?.offsetHeight || 64) + 24) },
      });
    } catch (error) {
      /* smooth scrolling is a nice-to-have: native scrolling keeps working */
    }
  };
  document.head.append(script);
}

async function start() {
  initTheme();
  initCursor();
  initMenu();
  try {
    const data = await loadData();
    bindText(data.site);
    if (document.body.dataset.page === 'project') initProjectPage(data);
    else initHome(data);
    bindResume(data.site);
    initFooter(data.site);
    observeReveals();
    initBackground();
    initSpotlight();
    initSmoothScroll();
  } catch (error) {
    console.error(error);
    showLoadError(error);
  }
  initScrollUi();
}

start();
