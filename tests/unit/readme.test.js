/**
 * js/readme.js, run on project.html against a small made-up README with the
 * cases it has to handle: GitHub's heading wrappers, a tagline, badges (one
 * linking within the README, one to a download, one build status), a
 * repo-relative link and image, an expiring video and a table.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');
const hex = (s) => Buffer.from(s).toString('hex');
const README = `<div id="readme" class="md"><article class="markdown-body entry-content">
<div class="markdown-heading"><h1 class="heading-element">Demo Project</h1><a id="user-content-demo-project" class="anchor" href="#demo-project"><svg class="octicon"></svg></a></div>
<p><strong>Counts things on a phone, fully offline.</strong></p>
<p><a href="#requirements"><img src="https://camo.githubusercontent.com/abc123/${hex('https://img.shields.io/badge/platform-Android%2010%2B-3DDC84')}" alt="Platform"></a>
<a href="https://example.com/download"><img src="https://img.shields.io/badge/Download-APK-black" alt="Download"></a>
<img src="https://github.com/o/r/actions/workflows/ci.yml/badge.svg" alt="CI"></p>
<p>The intro stays in the text, because only the first short paragraph becomes the tagline.</p>
<div class="markdown-heading"><h2 class="heading-element">Usage</h2><a id="user-content-usage" class="anchor" href="#usage"></a></div>
<p>See <a href="docs/guide.md">the guide</a>.</p>
<p><img src="docs/shot.png" alt="Screenshot of the app"></p>
<video src="https://private-user-images.githubusercontent.com/1/2.mp4?jwt=abc"></video>
<div class="markdown-heading"><h2 class="heading-element">Requirements</h2><a id="user-content-requirements" class="anchor" href="#requirements"></a></div>
<table><tbody><tr><td>Android 10</td></tr></tbody></table>
</article></div>`;

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];

beforeAll(async () => {
  const page = fs.readFileSync(path.join(ROOT, 'project.html'), 'utf8');
  document.documentElement.innerHTML = page.replace(/^[\s\S]*?<html[^>]*>|<\/html>[\s\S]*$/g, '');
  window.history.pushState({}, '', '/project.html?repo=demo');
  window.__READMES = { demo: README };
  window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  window.IntersectionObserver = class { observe() {} disconnect() {} };
  Object.defineProperty(document, 'fonts', { value: { ready: Promise.resolve() }, configurable: true });
  require('../../js/app.js');
  require('../../js/readme.js');
  await new Promise((resolve) => setTimeout(resolve, 0));
});

describe('README page', () => {
  test('takes the title from the README and names the notch after it', () => {
    expect($('[data-title]').textContent).toBe('Demo Project');
    expect(document.title).toContain('Demo Project');
    expect($('.face-label').textContent).toBe('Demo Project');
    expect($('.md h1')).toBeNull();
  });

  test('uses the first short paragraph as the tagline, and only that one', () => {
    expect($('[data-tagline]').hidden).toBe(false);
    expect($('[data-tagline]').textContent).toBe('Counts things on a phone, fully offline.');
    expect($('.md').textContent).toContain('The intro stays in the text');
  });

  test('turns static badges into details, keeping real links and dropping build badges', () => {
    const rows = $$('[data-details] > div').map((row) => ({
      label: row.querySelector('dt').textContent,
      value: row.querySelector('dd').textContent,
      href: row.querySelector('dd a') ? row.querySelector('dd a').getAttribute('href') : null,
    }));
    expect(rows).toEqual([
      { label: 'Platform', value: 'Android 10+', href: null },
      { label: 'Download', value: 'APK', href: 'https://example.com/download' },
    ]);
    expect($('.md img[alt="CI"]')).toBeNull();
  });

  test('opens links to other sites in a new tab: in the text and in the details', () => {
    [$('.md a[href*="guide.md"]'), $('[data-details] dd a')].forEach((a) => {
      expect(a.getAttribute('target')).toBe('_blank');
      expect(a.getAttribute('rel')).toBe('noopener');
    });
  });

  test('splits the README into sections, listed in the contents and the notch', () => {
    expect($$('.md > section').map((s) => s.id)).toEqual(['', 'usage', 'requirements']);
    expect($$('[data-toc-list] a').map((a) => a.getAttribute('href'))).toEqual(['#usage', '#requirements']);
    expect($$('[data-notch-links] a').map((a) => a.textContent)).toEqual(['Usage', 'Requirements']);
    expect($('[data-toc]').hidden).toBe(false);
  });

  test('points repo-relative links and images at the repository', () => {
    expect($('.md a[href*="guide.md"]').getAttribute('href')).toBe('https://github.com/atikulmunna/demo/blob/HEAD/docs/guide.md');
    expect($('.md img[alt="Screenshot of the app"]').getAttribute('src')).toBe('https://raw.githubusercontent.com/atikulmunna/demo/HEAD/docs/shot.png');
  });

  test('swaps an expiring GitHub video for a link, and wraps tables so they can scroll', () => {
    expect($('.md video')).toBeNull();
    expect($('.md').textContent).toContain('Watch the demo video on GitHub');
    expect($('.md .table-wrap > table')).not.toBeNull();
  });

  test('points every GitHub button at the repository', () => {
    $$('[data-github]').forEach((a) => expect(a.getAttribute('href')).toBe('https://github.com/atikulmunna/demo'));
  });
});
