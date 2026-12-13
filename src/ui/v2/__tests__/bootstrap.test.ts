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
  { name: 'first visit, OS dark: Day, v2 on', url: '/', store: {}, dark: true },
  { name: 'first visit, OS light', url: '/', store: {}, dark: false },
  { name: 'stored off (escape hatch)', url: '/', store: { 'edify.ui': 'off' }, dark: true },
  { name: 'legacy stored v2 still on', url: '/', store: { 'edify.ui': 'v2' }, dark: true },
  { name: 'flag from URL, OS dark', url: '/?ui=v2', store: {}, dark: true },
  { name: 'explicit auto, OS dark', url: '/', store: { 'edify.theme': 'auto' }, dark: true },
  { name: 'explicit auto, OS light', url: '/', store: { 'edify.theme': 'auto' }, dark: false },
  { name: 'night chosen over OS light', url: '/', store: { 'edify.theme': 'night' }, dark: false },
  { name: 'day chosen over OS dark', url: '/', store: { 'edify.theme': 'day' }, dark: true },
  { name: 'reduced motion stored', url: '/', store: { 'edify.motion': 'reduce' }, dark: false },
  { name: 'URL off beats default', url: '/?ui=off', store: {}, dark: true },
  { name: 'URL v2 beats stored off', url: '/?ui=v2', store: { 'edify.ui': 'off' }, dark: true },
  { name: 'no matchMedia', url: '/', store: {}, dark: 'missing' },
  { name: 'no matchMedia, auto', url: '/', store: { 'edify.theme': 'auto' }, dark: 'missing' },
  { name: 'garbage theme', url: '/', store: { 'edify.theme': 'purple' }, dark: true },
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

  it('first visit with an OS in dark mode is Day', () => {
    setMedia(true);
    run();
    expect(snap()).toMatchObject({ ui: 'v2', theme: 'day', pref: 'day', scheme: 'light' });
  });

  it('?ui=off persists and ?ui=v2 clears it', () => {
    window.history.replaceState({}, '', '/?ui=off');
    setMedia(false);
    run();
    expect(localStorage.getItem('edify.ui')).toBe('off');
    expect(document.documentElement.getAttribute('data-ui')).toBeNull();
    window.history.replaceState({}, '', '/?ui=v2');
    run();
    expect(localStorage.getItem('edify.ui')).toBeNull();
    expect(document.documentElement.getAttribute('data-ui')).toBe('v2');
  });

  it('sets Night before any bundle runs', () => {
    window.history.replaceState({}, '', '/');
    localStorage.setItem('edify.theme', 'night');
    setMedia(false);
    run();
    expect(document.documentElement.getAttribute('data-theme')).toBe('night');
    expect(document.documentElement.style.colorScheme).toBe('dark');
  });

  it('never throws when storage is blocked', () => {
    const orig = Object.getOwnPropertyDescriptor(window, 'localStorage')!;
    Object.defineProperty(window, 'localStorage', { configurable: true, get: () => { throw new Error('blocked'); } });
    try {
      window.history.replaceState({}, '', '/?ui=v2');
      setMedia(true);
      expect(run).not.toThrow();
      expect(document.documentElement.getAttribute('data-theme')).toBe('day');
    } finally {
      Object.defineProperty(window, 'localStorage', orig);
    }
  });

  it('is plain ES5 (no arrow functions, let/const or template literals) and small', () => {
    expect(BOOTSTRAP_SCRIPT).not.toMatch(/=>|\blet\b|\bconst\b|`/);
    expect(BOOTSTRAP_SCRIPT.length).toBeLessThan(1500);
  });
});
