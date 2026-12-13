import { describe, expect, it } from 'vitest';
import { STORAGE_KEYS, applyToDocument, normaliseTheme, parseUiParam, persistUiParam, readSettings, resolveTheme, type StorageLike } from '../settings';
import { usesV2Shell } from '../LegacyChrome';

function fakeStorage(init: Record<string, string> = {}): StorageLike & { data: Record<string, string> } {
  const data = { ...init };
  return {
    data,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => void (data[k] = v),
    removeItem: (k) => void delete data[k],
  };
}
function fakeDoc() {
  const attrs: Record<string, string> = {};
  const style = { colorScheme: '' };
  return { attrs, style, documentElement: { style, setAttribute: (n: string, v: string) => void (attrs[n] = v), removeAttribute: (n: string) => void delete attrs[n] } };
}

describe('ui=v2 flag', () => {
  it('parses the query param', () => {
    expect(parseUiParam('?ui=v2')).toBe('on');
    expect(parseUiParam('?a=1&ui=v2')).toBe('on');
    expect(parseUiParam('?ui=off')).toBe('off');
    expect(parseUiParam('?ui=v1')).toBe('off');
    expect(parseUiParam('?ui=v3')).toBeNull();
    expect(parseUiParam('')).toBeNull();
  });

  it('is off by default so existing screens are unchanged', () => {
    expect(readSettings(fakeStorage(), '')).toEqual({ v2: false, theme: 'auto', motion: 'system' });
  });

  it('persists ?ui=v2 to localStorage and ?ui=off clears it', () => {
    const st = fakeStorage();
    persistUiParam(st, '?ui=v2');
    expect(st.data[STORAGE_KEYS.ui]).toBe('v2');
    expect(readSettings(st, '').v2).toBe(true); // later visit without the param
    persistUiParam(st, '?other=1');
    expect(st.data[STORAGE_KEYS.ui]).toBe('v2'); // unrelated params leave it alone
    persistUiParam(st, '?ui=off');
    expect(STORAGE_KEYS.ui in st.data).toBe(false);
    expect(readSettings(st, '').v2).toBe(false);
  });

  it('lets the URL win over the stored value', () => {
    expect(readSettings(fakeStorage({ [STORAGE_KEYS.ui]: 'v2' }), '?ui=off').v2).toBe(false);
    expect(readSettings(fakeStorage(), '?ui=v2').v2).toBe(true);
  });

  it('survives storage that throws (private mode)', () => {
    const bad: StorageLike = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
      removeItem: () => {
        throw new Error('blocked');
      },
    };
    expect(readSettings(bad, '?ui=v2').v2).toBe(true);
    expect(() => persistUiParam(bad, '?ui=v2')).not.toThrow();
    expect(readSettings(undefined, '')).toEqual({ v2: false, theme: 'auto', motion: 'system' });
  });
});

describe('theme preference', () => {
  it('Auto follows the OS, Day and Night do not', () => {
    expect(resolveTheme('auto', true)).toBe('night');
    expect(resolveTheme('auto', false)).toBe('day');
    expect(resolveTheme('day', true)).toBe('day');
    expect(resolveTheme('night', false)).toBe('night');
  });
  it('treats unknown stored values as Auto', () => {
    expect(normaliseTheme('dark')).toBe('auto');
    expect(normaliseTheme(null)).toBe('auto');
    expect(normaliseTheme('night')).toBe('night');
    expect(readSettings(fakeStorage({ [STORAGE_KEYS.theme]: 'purple' })).theme).toBe('auto');
  });
});

describe('applyToDocument', () => {
  it('does not touch the old screens when the flag is off', () => {
    const d = fakeDoc();
    d.attrs['data-ui'] = 'v2';
    d.attrs['data-theme'] = 'dark'; // the old opt-in dark attribute must survive
    expect(applyToDocument(d, { v2: false, theme: 'night', motion: 'reduce' }, true)).toBeNull();
    expect(d.attrs['data-ui']).toBeUndefined();
    expect(d.attrs['data-theme']).toBe('dark');
    expect(d.style.colorScheme).toBe('');
  });
  it('sets data-ui, data-theme, color-scheme and motion when on', () => {
    const d = fakeDoc();
    expect(applyToDocument(d, { v2: true, theme: 'auto', motion: 'reduce' }, true)).toBe('night');
    expect(d.attrs).toMatchObject({ 'data-ui': 'v2', 'data-theme': 'night', 'data-theme-pref': 'auto', 'data-motion': 'reduce' });
    expect(d.style.colorScheme).toBe('dark');
    applyToDocument(d, { v2: true, theme: 'day', motion: 'system' }, true);
    expect(d.attrs['data-theme']).toBe('day');
    expect(d.attrs['data-motion']).toBeUndefined();
    expect(d.style.colorScheme).toBe('light');
  });
});

describe('legacy chrome', () => {
  it('hides the old header and footer only on v2-shell routes', () => {
    expect(usesV2Shell('/dev/ui')).toBe(true);
    expect(usesV2Shell('/dev/ui/x')).toBe(true);
    expect(usesV2Shell('/dev/uix')).toBe(false);
    expect(usesV2Shell('/start')).toBe(false);
    expect(usesV2Shell(null)).toBe(false);
  });
});
