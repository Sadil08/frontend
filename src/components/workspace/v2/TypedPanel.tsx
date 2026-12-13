'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import MathText from '../MathText';
import { MAX_TYPED_CHARS } from '../TypedAnswer';
import { SYMBOLS, TEMPLATES, insertAt, type SymbolDef } from './symbols';
import { useKeyboardInset } from './viewport';

const key =
  'v2-focus v2-state inline-flex h-12 min-w-[48px] shrink-0 items-center justify-center rounded-t-md border border-line-strong bg-surface-raised px-2 text-step-1 font-semibold text-ink hover:bg-surface-sunken';

/**
 * Typed answer with a maths symbol bar. While the on-screen keyboard is open the bar is pinned just above it
 * (visualViewport tells us where the keyboard starts); otherwise it sits above the box.
 */
export default function TypedPanel({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const area = useRef<HTMLTextAreaElement>(null);
  const caret = useRef<number | null>(null);
  const [focused, setFocused] = useState(false);
  const kb = useKeyboardInset();
  const pinned = kb > 0 && focused;

  useLayoutEffect(() => {
    if (caret.current !== null && area.current) {
      area.current.setSelectionRange(caret.current, caret.current);
      caret.current = null;
    }
  });

  const put = (s: SymbolDef) => {
    const el = area.current;
    if (!el) return;
    const r = insertAt(value, el.selectionStart ?? value.length, el.selectionEnd ?? value.length, s.insert, MAX_TYPED_CHARS);
    caret.current = r.caret;
    onChange(r.value);
    el.focus();
  };

  const bar = (
    <div
      role="toolbar"
      aria-label="Maths symbols"
      data-scroll-x
      data-testid="symbol-bar"
      className="v2-scroll-x flex gap-1.5 border-line bg-surface-raised p-1.5"
      style={pinned ? { position: 'fixed', left: 0, right: 0, bottom: kb, zIndex: 40, borderTopWidth: 1 } : { borderWidth: 1, borderRadius: 'var(--radius-md)' }}
    >
      {TEMPLATES.map((s) => (
        <button key={s.name} type="button" className={`${key} text-step-0`} aria-label={`Insert ${s.name}`} onMouseDown={(e) => e.preventDefault()} onClick={() => put(s)}>
          {s.label}
        </button>
      ))}
      <span className="mx-1 w-px shrink-0 self-stretch bg-line-strong" aria-hidden="true" />
      {SYMBOLS.map((s) => (
        <button key={s.name} type="button" className={key} aria-label={`Insert ${s.name}`} onMouseDown={(e) => e.preventDefault()} onClick={() => put(s)}>
          {s.label}
        </button>
      ))}
    </div>
  );

  return (
    <div className="flex min-h-0 flex-col gap-2" data-testid="typed-panel">
      {pinned ? <div style={{ height: 60 }} aria-hidden="true" /> : null}
      {bar}
      <label htmlFor="ws2-typed" className="text-step--1 font-semibold text-ink-soft">
        Your answer. Put maths between dollar signs, for example $x^2 + 1$.
      </label>
      <textarea
        id="ws2-typed"
        ref={area}
        className="v2-focus block min-h-[11rem] w-full resize-y rounded-t-md border border-line-strong bg-paper p-3 font-mono text-[16px] leading-relaxed text-ink"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        spellCheck={false}
        maxLength={MAX_TYPED_CHARS}
      />
      {value.includes('$') && (
        <div className="rounded-t-md border border-line bg-surface-sunken p-3" role="group" aria-label="Preview of your maths">
          <p className="text-step--1 text-ink-soft">Preview</p>
          <MathText text={value} />
        </div>
      )}
    </div>
  );
}
