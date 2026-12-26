/**
 * js/app.js on the home page: the theme switch, the project tabs and the notch.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const key = (el, name) => el.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true }));

beforeAll(() => {
  const page = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  document.documentElement.innerHTML = page.replace(/^[\s\S]*?<html[^>]*>|<\/html>[\s\S]*$/g, '');
  window.matchMedia = () => ({ matches: true, addEventListener() {}, removeEventListener() {} });
  window.IntersectionObserver = class { observe() {} disconnect() {} };
  window.requestAnimationFrame = () => 0;
  window.cancelAnimationFrame = () => {};
  Object.defineProperty(document, 'fonts', { value: { ready: Promise.resolve() }, configurable: true });
  require('../../js/app.js');
});

describe('Project tabs', () => {
  const visible = () => $$('[role=tabpanel]').filter((p) => !p.hidden).map((p) => p.id);

  test('start on the first area', () => {
    expect(visible()).toEqual(['panel-llm-agents']);
    expect($('#tab-llm-agents').getAttribute('aria-selected')).toBe('true');
  });

  test('a click shows that area and hides the rest', () => {
    $('#tab-research').click();
    expect(visible()).toEqual(['panel-research']);
    expect($('#tab-research').getAttribute('aria-selected')).toBe('true');
    expect($('#tab-llm-agents').getAttribute('aria-selected')).toBe('false');
  });

  test('arrow keys move between areas and wrap around', () => {
    $('#tab-research').focus();
    key($('#tab-research'), 'ArrowRight');
    expect(visible()).toEqual(['panel-llm-agents']);
    key($('#tab-llm-agents'), 'ArrowLeft');
    expect(visible()).toEqual(['panel-research']);
  });
});

describe('The notch', () => {
  const view = () => $('.notch').dataset.view;

  test('opens from its face and closes with Escape', () => {
    $('.notch-face').click();
    expect(view()).toBe('list');
    expect($('.notch-face').getAttribute('aria-expanded')).toBe('true');
    key(document, 'Escape');
    expect(view()).toBe('closed');
  });

  test('closes from its Close button and when a section link is used', () => {
    $('.notch-face').click();
    $('.notch-close').click();
    expect(view()).toBe('closed');
    $('.notch-face').click();
    $('.notch-links a[href="#research"]').click();
    expect(view()).toBe('closed');
  });
});

describe('The theme switch', () => {
  test('starts light, switches to dark and back, and remembers the choice', () => {
    const root = document.documentElement;
    const button = $('.theme-toggle');
    expect(root.dataset.theme).toBeUndefined();
    button.click();
    expect(root.dataset.theme).toBe('dark');
    expect(button.getAttribute('aria-pressed')).toBe('true');
    expect(localStorage.getItem('theme')).toBe('dark');
    expect($('meta[name="theme-color"]').getAttribute('content')).toBe('#0c0c0d');
    button.click();
    expect(root.dataset.theme).toBeUndefined();
    expect(localStorage.getItem('theme')).toBe('light');
  });
});


describe('Back to top', () => {
  const button = () => $('.to-top');
  const scrollToY = (y) => {
    Object.defineProperty(window, 'scrollY', { value: y, configurable: true });
    window.dispatchEvent(new Event('scroll'));
  };

  test('stays hidden, and out of the tab order, on the first screen', () => {
    scrollToY(0);
    expect(button().classList.contains('on')).toBe(false);
    expect(button().inert).toBe(true);
  });

  test('appears once you scroll past the first screen', () => {
    scrollToY(window.innerHeight * 2);
    expect(button().classList.contains('on')).toBe(true);
    expect(button().inert).toBe(false);
    expect(button().getAttribute('aria-label')).toBe('Back to top');
  });

  test('goes back to the top and moves focus to the heading', () => {
    window.scrollTo = jest.fn();
    scrollToY(window.innerHeight * 2);
    button().click();
    expect(window.scrollTo).toHaveBeenCalledWith({ top: 0 });
    expect(document.activeElement).toBe($('h1'));
  });
});
