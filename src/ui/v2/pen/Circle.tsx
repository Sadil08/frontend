import { useMemo, type ReactNode } from 'react';
import { circlePath } from './glyphs';
import { cx } from '../cx';

/**
 * A pen circle round whatever is inside (an error in a line of working). The ring is decorative (aria-hidden);
 * `label` is added as visually hidden text so the circled content is announced with its meaning. The ring is
 * drawn outside the box and is never clipped by the radius of a parent.
 */
export function Circle({ children, label, seed = 'circle', draw = false, className }: { children: ReactNode; label: string; seed?: string; draw?: boolean; className?: string }) {
  const shape = useMemo(() => circlePath(seed), [seed]);
  return (
    <span className={cx('relative inline-block px-2 py-1', className)}>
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
        className="pointer-events-none absolute -inset-1.5 h-[calc(100%+0.75rem)] w-[calc(100%+0.75rem)] text-pen"
        style={{ transform: `rotate(${shape.rotate}deg)`, overflow: 'visible' }}
      >
        <path d={shape.d} pathLength={1} vectorEffect="non-scaling-stroke" className={draw ? 'v2-draw' : undefined} />
      </svg>
    </span>
  );
}
