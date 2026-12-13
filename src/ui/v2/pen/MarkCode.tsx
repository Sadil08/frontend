import { useMemo, type ReactNode } from 'react';
import { CODE_PATTERN, GLYPH_FOR_STATE, codeShape, markLabel, type MarkState } from './glyphs';
import { MarkGlyph } from './MarkGlyph';
import { cx } from '../cx';

const COLOUR: Record<MarkState, string> = { awarded: 'text-positive', lost: 'text-pen', review: 'text-review' };

/** Handwritten-style code drawn as strokes (no font). Decorative: the surrounding control carries the name. */
function CodeDrawing({ code, seed, height = 20, className }: { code: string; seed: string; height?: number; className?: string }) {
  const shape = useMemo(() => codeShape(code, seed), [code, seed]);
  return (
    <svg
      viewBox={`0 0 ${shape.width} ${shape.height}`}
      height={height}
      width={(height * shape.width) / shape.height}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={className}
      style={{ transform: `rotate(${shape.rotate}deg)` }}
    >
      <path d={shape.d} />
    </svg>
  );
}

/**
 * Tick/cross/wave + handwritten code, one mark on the script. Without `onActivate` it is an image with the mark's
 * full name; with it, a real 44x44 button ("M1 awarded, method mark. Open explanation"). `reason` is the scheme line.
 */
export function MarkCode({
  code,
  state,
  reason,
  seed,
  onActivate,
  pressed,
  draw,
  className,
}: {
  code: string;
  state: MarkState;
  reason?: string;
  seed?: string;
  onActivate?: () => void;
  pressed?: boolean;
  draw?: boolean;
  className?: string;
}) {
  const safe = CODE_PATTERN.test(code);
  const s = seed ?? code;
  const inner: ReactNode = (
    <>
      <MarkGlyph kind={GLYPH_FOR_STATE[state]} seed={s} size={22} draw={draw} />
      {safe ? <CodeDrawing code={code} seed={s} /> : <span aria-hidden="true" className="font-serif italic">{code}</span>}
    </>
  );
  const cls = cx('inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-t-md px-1.5', COLOUR[state], className);
  if (onActivate) {
    return (
      <button type="button" onClick={onActivate} aria-pressed={pressed} aria-label={markLabel({ code, state, reason, interactive: true })} className={cx(cls, 'v2-focus v2-state hover:bg-surface-sunken aria-pressed:bg-surface-sunken')}>
        {inner}
      </button>
    );
  }
  return (
    <span role="img" aria-label={markLabel({ code, state, reason })} className={cls}>
      {inner}
    </span>
  );
}
