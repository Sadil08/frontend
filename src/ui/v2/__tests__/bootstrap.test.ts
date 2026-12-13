// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BOOTSTRAP_SCRIPT } from '../bootstrap';
import { applyToDocument, readSettings } from '../settings';

function setMedia(dark: boolean | 'missing') {
  (window as unknown as { matchMedia: unknown }).matchMedia = dark === 'missing' ? undefined : () => ({ matches: dark });
}
function run() {
  new Function(BOOTSTRAP_SCRIPT)();
}
const snap = () => {
  const el = document.documentElement;
  return { ui: el.getAttribute('data-ui'), theme: el.getAttribute('data-theme'), pref: el.getAttribute('data-theme-pref'), motion: el.getAttribute('data-motion'), scheme: el.style.colorScheme };
};
function reset() {
  const el = document.documentElement;
  for (const a of ['data-ui', 'data-theme', 'data-theme-pref', 'data-motion']) el.removeAttribute(a);
  el.style.colorScheme = '';
  localStorage.clear();
  window.history.replaceState({}, '', '/');
}
beforeEach(reset);
afterEach(reset);

const cases: Array<{ name: string; url: string; store: Record<string, string>; dark: boolean | 'missing' }> = [
  { name: 'flag off', url: '/', store: {}, dark: true },
  { name: 'flag from URL, OS dark, auto', url: '/?ui=v2', store: {}, dark: true },
  { name: 'flag from URL, OS light, auto', url: '/?ui=v2', store: {}, dark: false },
  { name: 'flag stored, night chosen over OS light', url: '/', store: { 'edify.ui': 'v2', 'edify.theme': 'night' }, dark: false },
  { name: 'flag stored, day chosen over OS dark', url: '/', store: { 'edify.ui': 'v2', 'edify.theme': 'day' }, dark: true },
  { name: 'reduced motion stored', url: '/', store: { 'edify.ui': 'v2', 'edify.motion': 'reduce' }, dark: false },
  { name: 'URL off beats stored on', url: '/?ui=off', store: { 'edify.ui': 'v2' }, dark: true },
  { name: 'no matchMedia', url: '/?ui=v2', store: {}, dark: 'missing' },
  { name: 'garbage theme', url: '/?ui=v2', store: { 'edify.theme': 'purple' }, dark: true },
];

describe('theme bootstrap script (no flash)', () => {
  for (const c of cases) {
    it(`matches the TypeScript logic: ${c.name}`, () => {
      // inline script
      window.history.replaceState({}, '', c.url);
      for (const [k, v] of Object.entries(c.store)) localStorage.setItem(k, v);
      setMedia(c.dark);
      run();
      const fromScript = snap();
      // TypeScript twin on a clean document with the same inputs
      const el = document.documentElement;
      for (const a of ['data-ui', 'data-theme', 'data-theme-pref', 'data-motion']) el.removeAttribute(a);
      el.style.colorScheme = '';
      const s = readSettings(localStorage, window.location.search);
      applyToDocument(document, s, c.dark === true);
      expect(fromScript).toEqual(snap());
    });
  }

  it('sets Night before any bundle runs and persists the flag', () => {
    window.history.replaceState({}, '', '/?ui=v2');
    localStorage.setItem('edify.theme', 'night');
    setMedia(false);
    run();
    expect(document.documentElement.getAttribute('data-theme')).toBe('night');
    expect(document.documentElement.style.colorScheme).toBe('dark');
    expect(localStorage.getItem('edify.ui')).toBe('v2');
  });

  it('never throws when storage is blocked', () => {
    const orig = Object.getOwnPropertyDescriptor(window, 'localStorage')!;
    Object.defineProperty(window, 'localStorage', { configurable: true, get: () => { throw new Error('blocked'); } });
    try {
      window.history.replaceState({}, '', '/?ui=v2');
      setMedia(true);
      expect(run).not.toThrow();
      expect(document.documentElement.getAttribute('data-theme')).toBe('night');
    } finally {
      Object.defineProperty(window, 'localStorage', orig);
    }
  });

  it('is plain ES5 (no arrow functions, let/const or template literals) and small', () => {
    expect(BOOTSTRAP_SCRIPT).not.toMatch(/=>|\blet\b|\bconst\b|`/);
    expect(BOOTSTRAP_SCRIPT.length).toBeLessThan(1500);
  });
});
