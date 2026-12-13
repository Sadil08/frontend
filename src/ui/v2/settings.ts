/**
 * UI v2 settings: the `ui` flag (on by default, `?ui=off` opts out), the theme preference (Auto / Day / Night) and the in-app reduced-motion setting.
 * Pure functions first (tested without a browser), then a tiny external store for React.
 * The inline script in bootstrap.ts mirrors applyToDocument() so the first paint is already correct (no flash);
 * bootstrap.test.ts runs both against the same inputs and compares the results.
 */
import { useSyncExternalStore } from 'react';

export const STORAGE_KEYS = { ui: 'edify.ui', theme: 'edify.theme', motion: 'edify.motion' } as const;
export type ThemePref = 'auto' | 'day' | 'night';
export type Theme = 'day' | 'night';
export type MotionPref = 'system' | 'reduce';
export interface UiSettings {
  /** true when the new UI is switched on */
  v2: boolean;
  theme: ThemePref;
  motion: MotionPref;
}
/** The new UI is on by default and the theme is Day; Auto (follow the OS) is an explicit choice. */
export const DEFAULT_SETTINGS: UiSettings = { v2: true, theme: 'day', motion: 'system' };

/** Minimal Storage shape so tests can pass a fake and private-mode browsers (which throw) are tolerated. */
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** `?ui=v2` turns the flag on, `?ui=off` (or `v1`) turns it off (escape hatch), anything else leaves the stored value alone. */
export function parseUiParam(search: string): 'on' | 'off' | null {
  const v = new URLSearchParams(search).get('ui');
  if (v === 'v2') return 'on';
  if (v === 'off' || v === 'v1') return 'off';
  return null;
}

export function normaliseTheme(v: unknown): ThemePref {
  return v === 'day' || v === 'night' || v === 'auto' ? v : 'day';
}

export function resolveTheme(pref: ThemePref, prefersDark: boolean): Theme {
  if (pref === 'day') return 'day';
  if (pref === 'night') return 'night';
  return prefersDark ? 'night' : 'day';
}

function safeGet(storage: StorageLike | undefined, key: string): string | null {
  try {
    return storage ? storage.getItem(key) : null;
  } catch {
    return null;
  }
}
function safeSet(storage: StorageLike | undefined, key: string, value: string | null): void {
  try {
    if (!storage) return;
    if (value === null) storage.removeItem(key);
    else storage.setItem(key, value);
  } catch {
    /* storage unavailable: the setting just does not persist */
  }
}

export function readSettings(storage: StorageLike | undefined, search = ''): UiSettings {
  const param = parseUiParam(search);
  const stored = safeGet(storage, STORAGE_KEYS.ui) !== 'off'; // only an explicit 'off' switches the new look off
  return {
    v2: param === 'on' ? true : param === 'off' ? false : stored,
    theme: normaliseTheme(safeGet(storage, STORAGE_KEYS.theme)),
    motion: safeGet(storage, STORAGE_KEYS.motion) === 'reduce' ? 'reduce' : 'system',
  };
}

/** Persists what the URL asked for: `?ui=off` sticks (key 'off'), `?ui=v2` clears it, back to the default (on). */
export function persistUiParam(storage: StorageLike | undefined, search: string): void {
  const param = parseUiParam(search);
  if (param === 'on') safeSet(storage, STORAGE_KEYS.ui, null);
  if (param === 'off') safeSet(storage, STORAGE_KEYS.ui, 'off');
}

export interface DocLike {
  documentElement: { setAttribute(n: string, v: string): void; removeAttribute(n: string): void; style: { colorScheme: string } };
}

/** Applies settings to <html>. With the flag off nothing is touched, so the old screens are unaffected. */
export function applyToDocument(doc: DocLike, s: UiSettings, prefersDark: boolean): Theme | null {
  const el = doc.documentElement;
  if (!s.v2) {
    el.removeAttribute('data-ui');
    el.removeAttribute('data-motion');
    return null;
  }
  const theme = resolveTheme(s.theme, prefersDark);
  el.setAttribute('data-ui', 'v2');
  el.setAttribute('data-theme', theme);
  el.setAttribute('data-theme-pref', s.theme);
  if (s.motion === 'reduce') el.setAttribute('data-motion', 'reduce');
  else el.removeAttribute('data-motion');
  el.style.colorScheme = theme === 'night' ? 'dark' : 'light';
  return theme;
}

/* ---- browser store ------------------------------------------------------------------------------------------- */

const EVENT = 'edify:ui-settings';
let cached: UiSettings = DEFAULT_SETTINGS;
let cachedKey = '';

function browserStorage(): StorageLike | undefined {
  try {
    return typeof window !== 'undefined' ? window.localStorage : undefined;
  } catch {
    return undefined;
  }
}

function snapshot(): UiSettings {
  const next = readSettings(browserStorage(), typeof window !== 'undefined' ? window.location.search : '');
  const key = `${next.v2}|${next.theme}|${next.motion}`;
  if (key !== cachedKey) {
    cachedKey = key;
    cached = next;
  }
  return cached;
}

function subscribe(cb: () => void): () => void {
  window.addEventListener(EVENT, cb);
  window.addEventListener('storage', cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener('storage', cb);
  };
}

function emit(): void {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(EVENT));
}

export const uiSettings = {
  get: snapshot,
  setV2(on: boolean): void {
    safeSet(browserStorage(), STORAGE_KEYS.ui, on ? null : 'off');
    emit();
  },
  setTheme(pref: ThemePref): void {
    safeSet(browserStorage(), STORAGE_KEYS.theme, pref === 'day' ? null : pref); // Day is the default, so it stores nothing
    emit();
  },
  setMotion(pref: MotionPref): void {
    safeSet(browserStorage(), STORAGE_KEYS.motion, pref === 'reduce' ? 'reduce' : null);
    emit();
  },
};

/** React hook; server snapshot is the default so hydration matches, the real value arrives right after mount. */
export function useUiSettings(): UiSettings {
  return useSyncExternalStore(subscribe, snapshot, () => DEFAULT_SETTINGS);
}
