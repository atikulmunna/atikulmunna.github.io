// The page works without this file: the sections read top to bottom and every
// project is listed. This adds the theme switch, the notch and the project tabs.

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

/* ---------- Theme ---------- */

// Light is the default. The switch remembers a choice in this browser only; a
// line in each page's <head> applies it before the page paints.
const themeButton = $('.theme-toggle');
if (themeButton) {
  const root = document.documentElement;
  const themeColor = $('meta[name="theme-color"]');
  const apply = (dark) => {
    if (dark) root.dataset.theme = 'dark';
    else delete root.dataset.theme;
    themeButton.setAttribute('aria-pressed', String(dark));
    if (themeColor) themeColor.content = dark ? '#0c0c0d' : '#fbfbfc';
  };
  apply(root.dataset.theme === 'dark');
  // Switching crossfades the whole page between themes (a View Transition) while
  // the icon turns, so the change feels continuous. Browsers without View
  // Transitions, and anyone who asks for reduced motion, get the instant switch.
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  themeButton.addEventListener('click', () => {
    const dark = root.dataset.theme !== 'dark';
    if (document.startViewTransition && !calm.matches) document.startViewTransition(() => apply(dark));
    else apply(dark);
    try { localStorage.setItem('theme', dark ? 'dark' : 'light'); } catch { /* storage is off */ }
  });
}

/* ---------- The notch ---------- */

// Sets up the notch from what the page holds now: its links, and the
// [data-section] blocks it names while closed. The README page fills both in
// after the README loads, so it marks its notch data-later and calls this itself.
function setupNotch(notch) {
  const face = $('.notch-face', notch);
  const inner = $('.face-inner', notch);
  const label = $('.face-label', notch);
  const panel = $('.notch-panel', notch);
  const links = $$('.notch-links a', notch);
  let view = 'closed';
  let byHover = false;
  let timer;

  const measure = () => {
    const target = view === 'closed' ? inner : panel;
    notch.style.setProperty('--w', `${target.offsetWidth}px`);
    notch.style.setProperty('--h', `${view === 'closed' ? 32 : target.offsetHeight}px`);
  };

  const show = (next) => {
    view = next;
    notch.dataset.view = next;
    face.setAttribute('aria-expanded', String(next === 'list'));
    panel.inert = next !== 'list';
    face.inert = next !== 'closed';
    measure();
  };

  const close = ({ refocus = false } = {}) => {
    if (view === 'closed') return;
    byHover = false;
    show('closed');
    if (refocus) face.focus();
  };

  face.addEventListener('click', () => {
    byHover = false;
    show('list');
    (links[0] || $('.notch-close', notch)).focus({ preventScroll: true });
  });
  notch.addEventListener('pointerenter', (e) => {
    if (e.pointerType !== 'mouse') return;
    clearTimeout(timer);
    if (view === 'closed') timer = setTimeout(() => { byHover = true; show('list'); }, 90);
  });
  notch.addEventListener('pointerleave', (e) => {
    if (e.pointerType !== 'mouse') return;
    clearTimeout(timer);
    if (view === 'list' && byHover) timer = setTimeout(close, 260);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') close({ refocus: notch.contains(document.activeElement) });
  });
  document.addEventListener('pointerdown', (e) => {
    if (!notch.contains(e.target)) close();
  });
  notch.addEventListener('focusout', (e) => {
    if (view === 'list' && !byHover && e.relatedTarget && !notch.contains(e.relatedTarget)) close();
  });
  $('.notch-close', notch).addEventListener('click', () => close({ refocus: true }));
  links.forEach((a) => a.addEventListener('click', () => close()));

  // While closed, the notch names the section you're reading, and the links to
  // that section (in the notch and in a page's contents list) are marked.
  const sections = $$('[data-section]');
  const marks = $$('.notch-links a, .toc a');
  const seen = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) target.inView = isIntersecting;
    const current = sections.find((s) => s.inView);
    const name = current ? current.dataset.section : '';
    if (name) notch.dataset.section = current.id;
    else delete notch.dataset.section;
    label.textContent = name || label.dataset.idle;
    face.setAttribute('aria-label', `${label.textContent}, open the section menu`);
    const here = name ? `#${current.id}` : '#top';
    marks.forEach((a) => a.classList.toggle('here', a.hash === here));
    if (view === 'closed') measure();
  }, { rootMargin: '-45% 0px -54% 0px' });
  sections.forEach((s) => seen.observe(s));

  show('closed');
  addEventListener('resize', measure);
  document.fonts.ready.then(measure);
}

window.setupNotch = setupNotch;
const notch = $('.notch');
if (notch && !notch.hasAttribute('data-later')) setupNotch(notch);

/* ---------- Project tabs ---------- */

const tabs = $$('[role=tab]');
if (tabs.length) {
  const pick = (tab) => {
    for (const t of tabs) {
      const on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
    }
  };
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => pick(tab));
    tab.addEventListener('keydown', (e) => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (!step) return;
      e.preventDefault();
      const next = tabs[(i + step + tabs.length) % tabs.length];
      pick(next);
      next.focus();
    });
  });
  pick(tabs.find((t) => t.getAttribute('aria-selected') === 'true') || tabs[0]);
}

