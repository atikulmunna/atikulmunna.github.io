/**
 * css/style.css: the colour tokens stay readable, text is never justified, and
 * motion stops for people who ask for less of it.
 */
const fs = require('fs');
const path = require('path');

const css = fs.readFileSync(path.join(__dirname, '..', '..', 'css', 'style.css'), 'utf8');
const lightBlock = css.match(/:root\s*{([^}]*)}/)[1];
const darkBlock = css.match(/:root\[data-theme=dark\]\s*{([^}]*)}/)[1];
const tokenIn = (block, name) => {
  const match = block.match(new RegExp(`--${name}:\\s*(#[0-9a-f]{3,6})`, 'i'));
  if (!match) throw new Error(`--${name} is not set`);
  return match[1];
};

// WCAG relative luminance and contrast ratio.
function luminance(hex) {
  let h = hex.replace('#', '');
  if (h.length === 3) h = [...h].map((c) => c + c).join('');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

describe.each([['light', lightBlock], ['dark', darkBlock]])('Colour, %s theme', (name, block) => {
  const token = (t) => tokenIn(block, t);

  test('body text on the page background passes WCAG AAA', () => {
    expect(contrast(token('ink'), token('paper'))).toBeGreaterThanOrEqual(7);
  });

  test('secondary text passes WCAG AA on the page and on grey panels', () => {
    expect(contrast(token('graphite'), token('paper'))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(token('graphite'), token('mist'))).toBeGreaterThanOrEqual(4.5);
  });

  test('button text passes WCAG AA on its button', () => {
    expect(contrast(token('button-ink'), token('button'))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(token('ink'), token('mist'))).toBeGreaterThanOrEqual(4.5);
  });
});

describe('Typography and motion', () => {
  test('text is never justified', () => {
    expect(css).not.toMatch(/text-align:\s*justify/);
  });

  test('the Gantari font is self-hosted', () => {
    expect(css).toMatch(/@font-face\s*{[^}]*font-family:\s*Gantari[^}]*url\(\.\.\/assets\/fonts\/gantari\.woff2\)/);
    expect(fs.existsSync(path.join(__dirname, '..', '..', 'assets', 'fonts', 'gantari.woff2'))).toBe(true);
  });

  test('keyboard focus is always visible', () => {
    expect(css).toMatch(/:focus-visible\s*{[^}]*outline:/);
  });

  test('reduced motion turns off transitions and animations', () => {
    const block = css.match(/@media \(prefers-reduced-motion: reduce\)\s*{([\s\S]*?)\n}/);
    expect(block).not.toBeNull();
    expect(block[1]).toMatch(/transition-duration:\s*\.01ms\s*!important/);
    expect(block[1]).toMatch(/animation:\s*none\s*!important/);
  });
});

describe('Hover', () => {
  test('hover effects only apply on devices that truly hover, so nothing stays lit after a tap', () => {
    const css = fs.readFileSync(path.join(__dirname, '..', '..', 'css', 'style.css'), 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/@media \(hover: hover\) \{[^\n]*\} \}/g, '')
      .replace(/@media \(hover: hover\) \{\n[\s\S]*?\n\}/g, '');
    const loose = css.split('\n').filter((line) => line.includes(':hover') && !line.includes('.tabs [aria-selected=true]'));
    expect(loose).toEqual([]);
  });
});
