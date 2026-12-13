'use client';

import MathText from './MathText';
import { ui } from '@/components/mypapers/ui';

/** The server refuses longer typed answers, so stop at the same limit instead of failing later with a vague error. */
export const MAX_TYPED_CHARS = 20000;

export default function TypedAnswer({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <label htmlFor="typed-answer" className={ui.label}>Your answer (use $...$ around maths, for example $x^2 + 1$)</label>
      <textarea
        id="typed-answer"
        className={`${ui.input} min-h-[12rem] font-mono`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        spellCheck={false}
        maxLength={MAX_TYPED_CHARS}
      />
      {value.includes('$') && (
        <div className="mt-t-xs rounded-t-md border border-line bg-surface-sunken p-t-sm" role="group" aria-label="Preview of your maths">
          <p className={ui.muted}>Preview</p>
          <MathText text={value} />
        </div>
      )}
    </div>
  );
}
