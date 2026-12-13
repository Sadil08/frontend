import { useMemo } from 'react';
import { GLYPH_LABEL, glyphShape, type GlyphKind } from './glyphs';
import { cx } from '../cx';

const COLOUR: Record<GlyphKind, string> = { tick: 'text-positive', cross: 'text-pen', wave: 'text-review' };

/**
 * Hand-drawn tick, cross or wavy underline. Shape carries the meaning, colour is the second channel.
 * With `label` it is an image with that name; without it the glyph is decorative (aria-hidden) and the parent must
 * carry the name (as MarkCode does). `draw` plays the 200ms draw-on once; reduced motion removes it in CSS.
 */
export function MarkGlyph({ kind, seed = kind, size = 24, label, draw = false, className }: { kind: GlyphKind; seed?: string; size?: number; label?: string | true; draw?: boolean; className?: string }) {
  const shape = useMemo(() => glyphShape(kind, seed), [kind, seed]);
  const name = label === true ? GLYPH_LABEL[kind] : label;
  return (
    <svg
      viewBox={shape.viewBox}
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={2.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      overflow="visible"
      role={name ? 'img' : undefined}
      aria-label={name || undefined}
      aria-hidden={name ? undefined : true}
      focusable="false"
      data-glyph={kind}
      className={cx('shrink-0', COLOUR[kind], className)}
      style={{ transform: `rotate(${shape.rotate}deg)` }}
    >
      <path d={shape.d} pathLength={1} className={draw ? 'v2-draw' : undefined} />
    </svg>
  );
}
