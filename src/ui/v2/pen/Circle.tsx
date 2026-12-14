import { useMemo, type ReactNode } from 'react';
import { circlePath } from './glyphs';
import { cx } from '../cx';

/**
 * A pen circle round whatever is inside (an error in a line of working). The ring is decorative (aria-hidden);
 * `label` is added as visually hidden text so the circled content is announced with its meaning. The ring is
 * drawn outside the box and is never clipped by the radius of a parent.
 * Geometry: the box has 6px/2px of padding and the ring is 4px outside the box, so the ring reaches about 10px beyond
 * the text sideways. The 8px side margin keeps that ring clear of neighbouring text (a closing bracket right before
 * it, for example) with a gap of about 5px. Keep the two in step; scripts/check-landing-circle.mjs measures it in Chrome.
 */
export function Circle({ children, label, seed = 'circle', draw = false, className }: { children: ReactNode; label: string; seed?: string; draw?: boolean; className?: string }) {
  const shape = useMemo(() => circlePath(seed), [seed]);
  return (
    <span className={cx('relative mx-2 inline-block px-1.5 py-0.5', className)}>
      <span className="v2-sr-only">Circled, {label}: </span>
      {children}
      <svg
        viewBox="0 0 100 60"
        preserveAspectRatio="none"
        fill="none"
        stroke="currentColor"
        strokeWidth={2.2}
        strokeLinecap="round"
        aria-hidden="true"
        focusable="false"
        data-circle=""
        className="pointer-events-none absolute -inset-1 h-[calc(100%+0.5rem)] w-[calc(100%+0.5rem)] text-pen"
        style={{ transform: `rotate(${shape.rotate}deg)`, overflow: 'visible' }}
      >
        <path d={shape.d} pathLength={1} vectorEffect="non-scaling-stroke" className={draw ? 'v2-draw' : undefined} />
      </svg>
    </span>
  );
}
