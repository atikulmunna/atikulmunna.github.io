// The page works without this file: the sections read top to bottom and every
// project is listed. This adds the theme switch, the notch, the back-to-top
// button and the project tabs.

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

  // The label's words fly. When the section changes, the old name slides out and
  // blurs (upwards as you scroll down, downwards as you scroll up) while the new
  // one slides in from the other side, and the notch springs to the new width.
  // Both words share one grid cell, so the notch grows at once but only shrinks
  // once the old word is on its way out.
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const spring = getComputedStyle(document.documentElement).getPropertyValue('--spring').trim() || 'ease';
  const word = (text) => Object.assign(document.createElement('span'), { className: 'face-word', textContent: text });
  let shown = word(label.textContent);
  label.replaceChildren(shown);
  const fly = (el, keyframes, options) => {
    try { return el.animate(keyframes, options); } catch { return el.animate(keyframes, { ...options, easing: 'ease' }); }
  };
  const say = (text, down) => {
    if (shown.textContent === text) return;
    $$('.face-word', label).filter((w) => w !== shown).forEach((w) => w.remove());
    const old = shown;
    shown = word(text);
    if (calm.matches || !label.offsetParent || !old.animate) {
      old.replaceWith(shown);
      return;
    }
    label.append(shown);
    const shrinking = shown.offsetWidth < old.offsetWidth;
    const d = down ? 1 : -1;
    const leave = () => { old.remove(); if (view === 'closed') measure(); };
    fly(old, [
      { transform: 'translateY(0)', opacity: 1, filter: 'blur(0)' },
      { transform: `translateY(${-26 * d}px)`, opacity: 0, filter: 'blur(4px)' },
    ], { duration: 320, easing: 'cubic-bezier(.4, 0, .7, .2)', fill: 'forwards' }).finished.then(leave, leave);
    fly(shown, [
      { transform: `translateY(${26 * d}px)`, opacity: 0, filter: 'blur(4px)' },
      { transform: 'translateY(0)', opacity: 1, filter: 'blur(0)' },
    ], { duration: 620, easing: spring });
    if (shrinking) setTimeout(() => { old.classList.add('leaving'); if (view === 'closed') measure(); }, 150);
  };

  // While closed, the notch names the section you're reading, and the links to
  // that section (in the notch and in a page's contents list) are marked.
  const sections = $$('[data-section]');
  let lastIndex = -1;
  const marks = $$('.notch-links a, .toc a');
  const seen = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) target.inView = isIntersecting;
    const current = sections.find((s) => s.inView);
    const name = current ? current.dataset.section : '';
    if (name) notch.dataset.section = current.id;
    else delete notch.dataset.section;
    const index = current ? sections.indexOf(current) : -1;
    say(name || label.dataset.idle, index >= lastIndex);
    lastIndex = index;
    face.setAttribute('aria-label', `${name || label.dataset.idle}, open the section menu`);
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

/* ---------- Back to top ---------- */

// A rocket floats in the corner once you're past the first screen, with no
// container round it. Hovering lights its engine. Clicking launches it: a cloud
// billows out of the engine, the rocket shudders at ignition and climbs while
// the page glides back to the top, then hits the theme switch's moon or sun,
// which splits in half and tumbles away before popping back, and the rocket
// carries on off the screen. Focus moves to the page heading. With reduced
// motion there is no launch: the page simply goes to the top.
// The rocket is a layer of glass cut to the rocket's shape (css/style.css),
// with its flame drawn separately so the cut-out doesn't hide it.
const ROCKET = '<span class="ship-glass"></span><svg class="ship-flame" viewBox="0 0 24 32" aria-hidden="true">'
  + '<g class="flame"><path d="M10 21.4h4c0 3.1-1 5.7-2 8.2-1-2.5-2-5.1-2-8.2z" fill="#ff9f0a"/><path d="M11 21.4h2c0 1.9-.5 3.4-1 4.9-.5-1.5-1-3-1-4.9z" fill="#ffd60a"/></g></svg>';
const toTop = Object.assign(document.createElement('button'), { className: 'to-top', type: 'button', innerHTML: `<span class="to-top-ship">${ROCKET}</span>` });
toTop.setAttribute('aria-label', 'Back to top');
document.body.append(toTop);
let toTopOn;
const syncToTop = () => {
  const on = scrollY > innerHeight * 0.75;
  if (on === toTopOn) return;
  toTopOn = on;
  toTop.classList.toggle('on', on);
  toTop.inert = !on;
};
addEventListener('scroll', syncToTop, { passive: true });
addEventListener('resize', syncToTop);
syncToTop();

const still = matchMedia('(prefers-reduced-motion: reduce)');
let launching = false;
const focusHeading = () => {
  const heading = $('h1');
  if (heading) {
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  }
};

// The glide back up is timed here rather than left to the browser's smooth
// scrolling, so the rocket meets the theme switch just as the top of the page
// arrives. It stops if you scroll yourself.
const glideToTop = (duration) => {
  const from = scrollY;
  const start = performance.now();
  let stopped = false;
  const stop = () => { stopped = true; };
  addEventListener('wheel', stop, { once: true, passive: true });
  addEventListener('touchstart', stop, { once: true, passive: true });
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
  const step = (now) => {
    if (stopped) return;
    const t = Math.min(1, (now - start) / duration);
    scrollTo({ top: from * (1 - ease(t)), behavior: 'instant' });
    if (t < 1) requestAnimationFrame(step);
    else { removeEventListener('wheel', stop); removeEventListener('touchstart', stop); }
  };
  requestAnimationFrame(step);
};

// The theme switch's moon or sun splits in half: the halves tumble apart and
// fade over a burst of sparks, then the icon pops back.
const slice = (icon) => {
  const r = icon.getBoundingClientRect();
  const cx = r.left + r.width / 2;
  const cy = r.top + r.height / 2;
  const colour = getComputedStyle(icon).color;
  ['inset(-20% 50% -20% -20%)', 'inset(-20% -20% -20% 50%)'].forEach((clip, i) => {
    const half = icon.cloneNode(true);
    half.classList.add('icon-half');
    Object.assign(half.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, clipPath: clip, color: colour });
    document.body.append(half);
    const side = i ? 1 : -1;
    half.animate([
      { transform: 'none', opacity: 1 },
      { transform: `translate(${side * 10}px, 7px) rotate(${side * 32}deg)`, opacity: 0 },
    ], { duration: 620, easing: 'cubic-bezier(.2, .7, .3, 1)', fill: 'forwards' }).finished.then(() => half.remove());
  });
  for (let k = 0; k < 7; k += 1) {
    const spark = Object.assign(document.createElement('span'), { className: 'spark' });
    Object.assign(spark.style, { left: `${cx}px`, top: `${cy}px` });
    document.body.append(spark);
    const angle = (k / 7) * Math.PI * 2 + Math.random() * 0.5;
    const reach = 12 + Math.random() * 8;
    spark.animate([
      { transform: 'translate(-50%, -50%) scale(1)', opacity: 1 },
      { transform: `translate(calc(-50% + ${Math.cos(angle) * reach}px), calc(-50% + ${Math.sin(angle) * reach}px)) scale(.2)`, opacity: 0 },
    ], { duration: 420, easing: 'cubic-bezier(.2, .7, .3, 1)', fill: 'forwards' }).finished.then(() => spark.remove());
  }
  icon.animate([
    { opacity: 0, transform: 'scale(.4)' },
    { opacity: 0, transform: 'scale(.4)', offset: 0.6 },
    { opacity: 1, transform: 'scale(1)' },
  ], { duration: 1100, easing: getComputedStyle(document.documentElement).getPropertyValue('--spring').trim() || 'ease' });
};

toTop.addEventListener('click', () => {
  if (still.matches || !toTop.animate) {
    scrollTo({ top: 0 });
    focusHeading();
    return;
  }
  if (launching) return;
  launching = true;
  // The flying rocket starts exactly where the floating one is, so the swap
  // can't be seen.
  const ship = $('.to-top-ship', toTop).getBoundingClientRect();
  const x = ship.left + ship.width / 2;
  const y = ship.top + ship.height / 2;
  const at = (el, top) => { el.style.left = `${x}px`; el.style.top = `${top}px`; document.body.append(el); return el; };
  const rocket = at(Object.assign(document.createElement('span'), { className: 'rocket', innerHTML: ROCKET }), y);
  toTop.classList.add('launching');
  // Smoke: soft puffs that fade to nothing at the edge, so they merge into one
  // cloud. A ground cloud rolls sideways out of the engine, rising a little as
  // it spreads and thins.
  const engine = y + ship.height * 0.42;
  const puff = (px, py, size, keyframes, options) => {
    const smoke = Object.assign(document.createElement('span'), { className: 'smoke' });
    Object.assign(smoke.style, { left: `${px}px`, top: `${py}px`, width: `${size}px`, height: `${size}px` });
    document.body.append(smoke);
    smoke.animate(keyframes, { easing: 'cubic-bezier(.15, .6, .3, 1)', fill: 'both', ...options }).finished.then(() => smoke.remove());
  };
  for (let i = 0; i < 12; i += 1) {
    const spread = (8 + Math.random() * 56) * (i % 2 ? 1 : -1);
    const rise = 6 - Math.random() * 22;
    puff(x, engine, 34 + Math.random() * 36, [
      { transform: 'translate(-50%, -50%) scale(.2)', opacity: 0 },
      { transform: `translate(calc(-50% + ${spread * 0.45}px), calc(-50% + ${rise * 0.45}px)) scale(.9)`, opacity: 1, offset: 0.2 },
      { transform: `translate(calc(-50% + ${spread}px), calc(-50% + ${rise}px)) scale(1.7)`, opacity: 0 },
    ], { duration: 1500 + Math.random() * 800, delay: 30 + i * 28 });
  }
  // Aim at the switch's icon where it will be once the page is at the top (the
  // bar scrolls with the page), arriving after the glide has finished.
  const toggle = $('.theme-toggle');
  const icon = toggle && $$('svg', toggle).find((s) => getComputedStyle(s).display !== 'none');
  const box = icon && icon.getBoundingClientRect();
  const hit = box ? { x: box.left + box.width / 2 - x, y: box.top + scrollY + box.height / 2 - y } : { x: 0, y: -(y + 120) };
  const duration = 1600;
  const meet = 0.8;
  const beyond = { x: hit.x * ((y + 140) / -hit.y), y: -(y + 140) };
  const tilt = Math.atan2(hit.x, -hit.y) * (180 / Math.PI);
  const flight = rocket.animate([
    { transform: 'translate(-50%, -50%)' },
    { transform: 'translate(-50%, -50%) translate(-1.5px, 1px) rotate(-3deg)', offset: 0.05 },
    { transform: 'translate(-50%, -50%) translate(1.5px, -1px) rotate(3deg)', offset: 0.1 },
    { transform: 'translate(-50%, -50%) translate(-1px, 0) rotate(-2deg)', offset: 0.15 },
    { transform: 'translate(-50%, -50%)', offset: 0.18, easing: 'cubic-bezier(.55, 0, .95, .6)' },
    { transform: `translate(-50%, -50%) translate(${hit.x}px, ${hit.y}px) rotate(${tilt}deg)`, offset: meet },
    { transform: `translate(-50%, -50%) translate(${beyond.x}px, ${beyond.y}px) rotate(${tilt}deg)` },
  ], { duration, fill: 'forwards' });
  // Timed from the flight's own start (it begins a frame or two after the
  // click), and the split happens on the first frame the rocket reaches the icon.
  flight.ready.then(() => {
    setTimeout(() => glideToTop(850), 240);
    // Once it lifts off, the rocket leaves a plume: a puff every frame, each
    // widening and thinning behind it, so they overlap into one continuous
    // trail.
    const trail = () => {
      const t = flight.currentTime || 0;
      if (t > duration * 0.18) {
        const r = rocket.getBoundingClientRect();
        puff(r.left + r.width / 2 + (Math.random() * 4 - 2), r.bottom - 8, 18 + Math.random() * 14, [
          { transform: 'translate(-50%, -50%) scale(.6)', opacity: 0.6 },
          { transform: `translate(calc(-50% + ${Math.random() * 20 - 10}px), calc(-50% + ${14 + Math.random() * 12}px)) scale(2.4)`, opacity: 0 },
        ], { duration: 1000 + Math.random() * 500, easing: 'ease-out' });
      }
      if (t < duration * 0.6) requestAnimationFrame(trail);
    };
    requestAnimationFrame(trail);
    if (!icon) return;
    const watch = () => {
      if (flight.currentTime >= duration * meet) slice(icon);
      else requestAnimationFrame(watch);
    };
    requestAnimationFrame(watch);
  });
  flight.finished.then(() => {
    rocket.remove();
    toTop.classList.remove('launching');
    launching = false;
    focusHeading();
  });
});

/* ---------- Project tabs ---------- */

// The areas switch like a macOS segmented control: a raised thumb springs to
// the chosen area. The new area's cards glide in from the side you're heading
// towards, and the section's height eases to fit them. Reduced motion switches
// instantly.
const tabs = $$('[role=tab]');
if (tabs.length) {
  const list = tabs[0].parentElement;
  const more = list.closest('.more') || list.parentElement;
  const thumb = Object.assign(document.createElement('span'), { className: 'tabs-thumb' });
  thumb.setAttribute('aria-hidden', 'true');
  list.prepend(thumb);
  const glide = getComputedStyle(document.documentElement).getPropertyValue('--spring').trim() || 'ease';
  let current = null;

  const place = (tab, animate) => {
    if (!animate) thumb.style.transition = 'none';
    thumb.style.setProperty('--tx', `${tab.offsetLeft}px`);
    thumb.style.setProperty('--tw', `${tab.offsetWidth}px`);
    if (!animate) {
      void thumb.offsetWidth;
      thumb.style.transition = '';
    }
  };

  const pick = (tab, animate = true) => {
    const from = tabs.indexOf(current);
    const to = tabs.indexOf(tab);
    const before = more.offsetHeight;
    for (const t of tabs) {
      const on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
    }
    const moving = animate && current && current !== tab && !still.matches;
    place(tab, moving);
    // On a narrow screen the track scrolls: keep the chosen area in view.
    if (list.scrollWidth > list.clientWidth && typeof list.scrollTo === 'function') {
      list.scrollTo({ left: tab.offsetLeft - (list.clientWidth - tab.offsetWidth) / 2, behavior: moving ? 'smooth' : 'auto' });
    }
    current = tab;
    if (!moving || !tab.animate) return;
    const panel = document.getElementById(tab.getAttribute('aria-controls'));
    const side = to > from ? 1 : -1;
    $$('.card', panel).forEach((card, i) => card.animate([
      { opacity: 0, transform: `translateX(${24 * side}px)`, filter: 'blur(4px)' },
      { opacity: 1, transform: 'none', filter: 'blur(0)' },
    ], { duration: 560, delay: Math.min(i, 8) * 30, easing: glide, fill: 'backwards' }));
    const after = more.offsetHeight;
    if (after !== before) {
      more.style.overflow = 'clip';
      more.animate([{ height: `${before}px` }, { height: `${after}px` }], { duration: 480, easing: 'cubic-bezier(.3, .7, .2, 1)' })
        .finished.then(() => { more.style.overflow = ''; }, () => { more.style.overflow = ''; });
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
  pick(tabs.find((t) => t.getAttribute('aria-selected') === 'true') || tabs[0], false);
  addEventListener('resize', () => place(current, false));
  document.fonts.ready.then(() => place(current, false));
}
