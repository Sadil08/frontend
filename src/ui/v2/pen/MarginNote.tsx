import { useMemo, type ReactNode } from 'react';
import { seededRandom } from './glyphs';
import { cx } from '../cx';

/**
 * One examiner note beside a question. Real text (readable, selectable, translatable) in the serif italic with a hand-drawn
 * bracket, tilted a little deterministically. It is an <aside> named "Examiner note" so screen readers can jump to it.
 */
export function MarginNote({ children, seed = 'note', className }: { children: ReactNode; seed?: string; className?: string }) {
  const rotate = useMemo(() => Math.round((-1.6 + seededRandom(`note:${seed}`)() * 2.4) * 100) / 100, [seed]);
  return (
    <aside aria-label="Examiner note" className={cx('relative max-w-prose border-l-[3px] border-pen py-1 pl-3 font-serif text-step-0 italic text-pen', className)} style={{ transform: `rotate(${rotate}deg)`, transformOrigin: 'left center' }}>
      {children}
    </aside>
  );
}
