import type { ReactNode } from 'react';
import { Icon, type IconName } from './icons';
import { cx } from './cx';

export type ChipTone = 'neutral' | 'accent' | 'positive' | 'pen' | 'caution' | 'review';
const TONE: Record<ChipTone, string> = {
  neutral: 'bg-surface-sunken text-ink border-line-strong',
  accent: 'bg-accent-soft text-accent-strong border-transparent',
  positive: 'bg-positive-soft text-positive border-transparent',
  pen: 'bg-pen-soft text-pen border-transparent',
  caution: 'bg-caution-soft text-caution border-transparent',
  review: 'bg-review-soft text-review border-transparent',
};
const ICON: Partial<Record<ChipTone, IconName>> = { positive: 'tick', pen: 'cross', review: 'wave', caution: 'alert' };

/** Status chip: tone colour + icon (when the tone has a shape) + the word. Not interactive. */
export function Chip({ tone = 'neutral', icon, children, className }: { tone?: ChipTone; icon?: IconName | false; children: ReactNode; className?: string }) {
  const name = icon === false ? undefined : icon ?? ICON[tone];
  return (
    <span className={cx('inline-flex items-center gap-1 rounded-t-pill border px-2.5 py-0.5 text-step--1 font-semibold', TONE[tone], className)}>
      {name ? <Icon name={name} size={14} strokeWidth={3} /> : null}
      {children}
    </span>
  );
}

export type MarkState = 'awarded' | 'lost' | 'review';
const STATE_TONE: Record<MarkState, ChipTone> = { awarded: 'positive', lost: 'pen', review: 'review' };

/** Compact mark chip, e.g. "Method 28/34". The accessible text spells out the state. */
export function MarkBadge({ state, children }: { state: MarkState; children: ReactNode }) {
  return (
    <Chip tone={STATE_TONE[state]}>
      <span className="v2-sr-only">{state === 'awarded' ? 'Awarded: ' : state === 'lost' ? 'Lost: ' : 'Needs review: '}</span>
      {children}
    </Chip>
  );
}
