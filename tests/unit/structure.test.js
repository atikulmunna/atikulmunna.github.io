/**
 * The home page's structure: what the design, the README pages and the two
 * bots (scripts/update-github-stats.js, scripts/fetch-readmes.js) rely on.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');
const html = read('index.html');
const doc = new DOMParser().parseFromString(html, 'text/html');

const detailsSlugs = [...doc.querySelectorAll('a[href^="project.html?repo="]')]
  .map((a) => new URLSearchParams(a.getAttribute('href').split('?')[1]).get('repo'));

describe('Home page structure', () => {
  test('sections come in the agreed order', () => {
    const ids = [...doc.querySelectorAll('main > section')].map((s) => s.id);
    expect(ids).toEqual(['top', 'experience', 'stack', 'projects', 'opensource', 'research', 'contact']);
  });

  test('the headline reads as plain words, with the blinking eyes hidden from screen readers', () => {
    const h1 = doc.querySelector('h1');
    expect(h1.textContent.replace(/\s+/g, ' ').trim()).toBe('Models that see. Agents that behave.');
    expect(h1.querySelector('svg.eyes').getAttribute('aria-hidden')).toBe('true');
  });

  test('has one h1 and never skips a heading level', () => {
    expect(doc.querySelectorAll('h1')).toHaveLength(1);
    let previous = 1;
    for (const heading of doc.querySelectorAll('h1, h2, h3, h4, h5, h6')) {
      const level = Number(heading.tagName[1]);
      expect(level - previous).toBeLessThanOrEqual(1);
      previous = level;
    }
  });

  test('every notch link points at a section, and every named section has a link', () => {
    const links = [...doc.querySelectorAll('.notch-links a')].map((a) => a.getAttribute('href'));
    links.forEach((href) => expect(doc.querySelector(href)).not.toBeNull());
    [...doc.querySelectorAll('[data-section]')]
      .filter((s) => s.dataset.section)
      .forEach((s) => expect(links).toContain(`#${s.id}`));
  });

  test('loads only the new stylesheet and scripts, each with a ?v= stamp for the release step', () => {
    const assets = [...doc.querySelectorAll('link[rel=stylesheet], script[src]')]
      .map((el) => el.getAttribute('href') || el.getAttribute('src'));
    expect(assets.map((a) => a.split('?')[0])).toEqual(['css/style.css', 'js/app.js']);
    assets.forEach((a) => expect(a).toMatch(/\?v=[^"]+$/));
  });

  test('has no inline styles', () => {
    expect(doc.querySelectorAll('[style]')).toHaveLength(0);
  });

  test('every image has alt text, a size, and a file behind it', () => {
    for (const img of doc.querySelectorAll('img')) {
      expect(img.hasAttribute('alt')).toBe(true);
      expect(Number(img.getAttribute('width'))).toBeGreaterThan(0);
      expect(Number(img.getAttribute('height'))).toBeGreaterThan(0);
      expect(fs.existsSync(path.join(ROOT, img.getAttribute('src')))).toBe(true);
    }
  });
});

describe('Stack', () => {
  const dock = [...doc.querySelectorAll('.dock li')];

  test('every Dock logo points at a symbol in the logo sprite, and has a name', () => {
    const sprite = read('assets/icons/tools.svg');
    expect(dock.length).toBeGreaterThan(0);
    dock.forEach((li) => {
      const [file, id] = li.querySelector('use').getAttribute('href').split('#');
      expect(file).toBe('assets/icons/tools.svg');
      expect(sprite).toContain(`<symbol id="${id}"`);
      expect(li.querySelector('.dock-name').textContent.trim()).not.toBe('');
    });
  });

  test('every Dock tool lights up on hover: its full-colour logo, or its brand colour', () => {
    const css = read('css/style.css');
    dock.forEach((li) => {
      const tool = li.dataset.tool;
      expect(tool).toBe(li.querySelector('use').getAttribute('href').split('#')[1]);
      const colour = li.querySelector('.dock-colour');
      if (colour) expect(fs.existsSync(path.join(ROOT, colour.getAttribute('src')))).toBe(true);
      else expect(css).toMatch(new RegExp(`\\.dock \\[data-tool=${tool}\\] \\{ --brand: #[0-9a-f]{6}; \\}`));
    });
  });

  test('every tool in the Dock is also in the full list', () => {
    const listed = [...doc.querySelectorAll('.chips li')].map((li) => li.textContent);
    dock.forEach((li) => expect(listed).toContain(li.querySelector('.dock-name').textContent));
  });
});

describe('Projects', () => {
  test('each tab controls a panel, and only the first panel shows at first', () => {
    const tabs = [...doc.querySelectorAll('[role=tab]')];
    expect(tabs).toHaveLength(6);
    tabs.forEach((tab, i) => {
      const panel = doc.getElementById(tab.getAttribute('aria-controls'));
      expect(panel).not.toBeNull();
      expect(panel.getAttribute('aria-labelledby')).toBe(tab.id);
      expect(panel.hasAttribute('hidden')).toBe(i > 0);
      expect(panel.querySelectorAll('.card').length).toBeGreaterThan(0);
    });
  });

  test('every Details link has a saved README', () => {
    expect(detailsSlugs.length).toBeGreaterThan(20);
    detailsSlugs.forEach((slug) => expect(fs.existsSync(path.join(ROOT, 'assets/readmes', `${slug}.js`))).toBe(true));
  });
});

describe('What the bots rely on', () => {
  test('the stats bot finds a number in each GitHub stat', () => {
    for (const key of ['repos', 'contributions', 'prs', 'stars']) {
      const match = html.match(new RegExp(`<span[^>]*data-github-stat="${key}"[^>]*>([^<]*)</span>`));
      expect(match).not.toBeNull();
      expect(match[1]).toMatch(/^\d+(\.\d+)?k?$/);
    }
  });

  test('the README fetcher sees a GitHub link for every project with a Details page', () => {
    const repos = new Set([...html.matchAll(/github\.com\/atikulmunna\/([A-Za-z0-9._-]+)/g)].map((m) => m[1]));
    detailsSlugs.forEach((slug) => expect(repos.has(slug)).toBe(true));
  });
});
