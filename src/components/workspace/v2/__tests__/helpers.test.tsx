// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { SYMBOLS, TEMPLATES, insertAt } from '../symbols';
import { defaultModeFor } from '../prefs';
import { keyboardInset, useKeyboardInset } from '../viewport';
import { isWorkspacePath } from '@/ui/v2/LegacyChrome';
import { saveText } from '../WorkspaceLayoutV2';

afterEach(() => {
  cleanup();
  Object.defineProperty(window, 'visualViewport', { configurable: true, value: undefined });
});

describe('symbol bar insertion', () => {
  it('inserts at the caret and moves it after the symbol', () => {
    expect(insertAt('x = 2', 5, 5, '²')).toEqual({ value: 'x = 2²', caret: 6 });
    expect(insertAt('ab', 1, 1, '×')).toEqual({ value: 'a×b', caret: 2 });
  });
  it('replaces a selection', () => {
    expect(insertAt('x = 2', 0, 1, 'θ')).toEqual({ value: 'θ = 2', caret: 1 });
  });
  it('puts the caret where the bar | marks in a template, and removes the marker', () => {
    expect(insertAt('', 0, 0, '\\frac{|}{}')).toEqual({ value: '\\frac{}{}', caret: 6 });
    expect(insertAt('a ', 2, 2, '$|$')).toEqual({ value: 'a $$', caret: 3 });
  });
  it('clamps a bad selection and respects the length limit', () => {
    expect(insertAt('abc', 99, 120, '!').value).toBe('abc!');
    expect(insertAt('abc', 1, 1, 'XYZ', 4)).toEqual({ value: 'abc', caret: 1 });
  });
  it('every key has a spoken name and something to insert', () => {
    for (const s of [...SYMBOLS, ...TEMPLATES]) {
      expect(s.name.length).toBeGreaterThanOrEqual(2);
      expect(s.insert.length).toBeGreaterThan(0);
    }
    expect(new Set([...SYMBOLS, ...TEMPLATES].map((s) => s.name)).size).toBe(SYMBOLS.length + TEMPLATES.length);
  });
});

describe('phone default mode', () => {
  it('wide screens start in Write; phones in the last used mode, else Photo', () => {
    expect(defaultModeFor(1180, null)).toBe('STYLUS');
    expect(defaultModeFor(1180, 'PHOTO')).toBe('STYLUS');
    expect(defaultModeFor(390, null)).toBe('PHOTO');
    expect(defaultModeFor(390, 'TYPED')).toBe('TYPED');
    expect(defaultModeFor(390, 'STYLUS')).toBe('STYLUS');
    expect(defaultModeFor(390, 'junk')).toBe('PHOTO');
    expect(defaultModeFor(600, null)).toBe('STYLUS');
  });
});

describe('on-screen keyboard', () => {
  it('counts only a big shrink of the visual viewport as a keyboard', () => {
    expect(keyboardInset(844, 844, 0)).toBe(0);
    expect(keyboardInset(844, 790, 0)).toBe(0); // browser bars
    expect(keyboardInset(844, 520, 0)).toBe(324);
    expect(keyboardInset(844, 500, 24)).toBe(320);
  });

  it('useKeyboardInset follows visualViewport resize events', () => {
    const listeners: Record<string, () => void> = {};
    const vv = { height: 844, offsetTop: 0, addEventListener: (t: string, f: () => void) => { listeners[t] = f; }, removeEventListener: () => {} };
    Object.defineProperty(window, 'visualViewport', { configurable: true, value: vv });
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 844 });
    function Probe() {
      return <p data-testid="kb">{useKeyboardInset()}</p>;
    }
    render(<Probe />);
    expect(screen.getByTestId('kb').textContent).toBe('0');
    act(() => {
      vv.height = 500;
      listeners.resize();
    });
    expect(screen.getByTestId('kb').textContent).toBe('344');
    act(() => {
      vv.height = 844;
      listeners.resize();
    });
    expect(screen.getByTestId('kb').textContent).toBe('0');
  });
});

describe('workspace chrome', () => {
  it('only the answer workspace route owns the whole screen', () => {
    expect(isWorkspacePath('/my-papers/abc/workspace')).toBe(true);
    expect(isWorkspacePath('/my-papers/abc/workspace/')).toBe(true);
    expect(isWorkspacePath('/my-papers/abc')).toBe(false);
    expect(isWorkspacePath('/my-papers/abc/workspace/x')).toBe(false);
    expect(isWorkspacePath(null)).toBe(false);
  });

  it('save text is quiet words, and says so when offline', () => {
    expect(saveText('saved', true)).toBe('Saved');
    expect(saveText('saving', true)).toBe('Saving…');
    expect(saveText('dirty', true)).toBe('Unsaved changes');
    expect(saveText('idle', true)).toBe('');
    expect(saveText('saved', false)).toMatch(/Offline/);
  });
});
