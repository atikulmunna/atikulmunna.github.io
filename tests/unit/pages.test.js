/**
 * The README page shell (project.html) and the three publication pages.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');
const parse = (file) => new DOMParser().parseFromString(fs.readFileSync(path.join(ROOT, file), 'utf8'), 'text/html');
const assetsOf = (doc) => [...doc.querySelectorAll('link[rel=stylesheet], script[src]')]
  .map((el) => el.getAttribute('href') || el.getAttribute('src'));

describe.each(['index.html', 'project.html', 'publications/chainattest.html', 'publications/flightmight.html', 'publications/resqswarm.html'])('Theme switch: %s', (file) => {
  const source = fs.readFileSync(path.join(ROOT, file), 'utf8');
  const doc = parse(file);

  test('has the switch in the top bar', () => {
    const button = doc.querySelector('.bar .theme-toggle');
    expect(button).not.toBeNull();
    expect(button.getAttribute('aria-pressed')).toBe('false');
  });

  test('applies a saved dark choice in <head>, before the page paints', () => {
    const head = source.slice(0, source.indexOf('</head>'));
    expect(head).toMatch(/localStorage\.getItem\('theme'\)==='dark'/);
  });
});

describe.each(['index.html', 'project.html', 'publications/chainattest.html', 'publications/flightmight.html', 'publications/resqswarm.html'])('Links: %s', (file) => {
  const links = [...parse(file).querySelectorAll('a[href]')];
  const otherSite = (a) => /^https?:\/\//.test(a.getAttribute('href')) && !/^https?:\/\/(www\.)?aimunna\.me(\/|$)/.test(a.getAttribute('href'));

  test('links to other sites open in a new tab, without access back to this page', () => {
    links.filter(otherSite).forEach((a) => {
      expect(a.getAttribute('target')).toBe('_blank');
      expect(a.getAttribute('rel')).toContain('noopener');
    });
  });

  test('its site icons point at files that exist', () => {
    const icons = [...parse(file).querySelectorAll('link[rel=icon], link[rel=apple-touch-icon]')];
    expect(icons.length).toBeGreaterThan(1);
    icons.forEach((link) => expect(fs.existsSync(path.join(ROOT, path.dirname(file), link.getAttribute('href')))).toBe(true));
  });

  test('links within the site, and email links, stay in the same tab', () => {
    links.filter((a) => !otherSite(a)).forEach((a) => expect(a.hasAttribute('target')).toBe(false));
  });
});

describe('README page (project.html)', () => {
  const doc = parse('project.html');

  test('loads the new stylesheet and both scripts', () => {
    expect(assetsOf(doc).map((a) => a.split('?')[0])).toEqual(['css/style.css', 'js/app.js', 'js/readme.js']);
  });

  test('has the places js/readme.js fills in', () => {
    for (const hook of ['data-title', 'data-tagline', 'data-details', 'data-figure', 'data-toc', 'data-toc-list', 'data-readme', 'data-notch-links']) {
      expect(doc.querySelector(`[${hook}]`)).not.toBeNull();
    }
  });

  test('its notch waits for the README before setting up', () => {
    expect(doc.querySelector('.notch').hasAttribute('data-later')).toBe(true);
  });
});

describe.each(['chainattest', 'flightmight', 'resqswarm'])('Publication page: %s', (name) => {
  const doc = parse(`publications/${name}.html`);

  test('loads the new stylesheet and script from one folder up, with ?v= stamps', () => {
    const assets = assetsOf(doc);
    expect(assets.map((a) => a.split('?')[0])).toEqual(['../css/style.css', '../js/app.js']);
    assets.forEach((a) => expect(a).toMatch(/\?v=/));
  });

  test('has one h1, its sections, and links back to the projects', () => {
    expect(doc.querySelectorAll('h1')).toHaveLength(1);
    expect(doc.querySelectorAll('article.md > section[data-section]').length).toBeGreaterThanOrEqual(3);
    expect(doc.querySelector('a[href="../index.html#projects"]')).not.toBeNull();
  });

  test('the notch and the contents list both link to every section', () => {
    const ids = [...doc.querySelectorAll('article.md > section')].map((s) => `#${s.id}`);
    const notch = [...doc.querySelectorAll('.notch-links a')].map((a) => a.getAttribute('href'));
    const toc = [...doc.querySelectorAll('.toc a')].map((a) => a.getAttribute('href'));
    expect(notch).toEqual(ids);
    expect(toc).toEqual(ids);
  });

  test('has no inline styles', () => {
    expect(doc.querySelectorAll('[style]')).toHaveLength(0);
  });
});
