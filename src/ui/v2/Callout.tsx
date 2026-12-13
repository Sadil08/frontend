import type { ReactNode } from 'react';
import { Icon, type IconName } from './icons';
import { cx } from './cx';

export type CalloutTone = 'info' | 'caution' | 'pen' | 'positive' | 'review';
const TONE: Record<CalloutTone, { box: string; icon: IconName; word: string }> = {
  info: { box: 'bg-accent-soft text-accent-strong border-accent', icon: 'info', word: 'Note' },
  caution: { box: 'bg-caution-soft text-caution border-caution', icon: 'alert', word: 'Careful' },
  pen: { box: 'bg-pen-soft text-pen border-pen', icon: 'cross', word: 'Problem' },
  positive: { box: 'bg-positive-soft text-positive border-positive', icon: 'tick', word: 'Done' },
  review: { box: 'bg-review-soft text-review border-review', icon: 'wave', word: 'Needs review' },
};

/** Status block: icon + visible word + colour, never colour alone. Errors use role=alert so they are announced. */
export function Callout({ tone = 'info', title, children, className }: { tone?: CalloutTone; title?: string; children?: ReactNode; className?: string }) {
  const t = TONE[tone];
  return (
    <div role={tone === 'pen' ? 'alert' : 'note'} className={cx('flex gap-3 rounded-t-lg border p-4', t.box, className)}>
      <Icon name={t.icon} size={22} strokeWidth={2.5} className="mt-0.5 shrink-0" />
      <div className="min-w-0">
        <p className="font-semibold">
          <span className="v2-sr-only">{t.word}: </span>
          {title ?? t.word}
        </p>
        {children ? <div className="mt-1 break-words text-step-0">{children}</div> : null}
      </div>
    </div>
  );
}
