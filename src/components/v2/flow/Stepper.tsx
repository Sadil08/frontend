import { Icon, type IconName } from '@/ui/v2/icons';
import { cx } from '@/ui/v2/cx';

export type StepState = 'done' | 'current' | 'waiting' | 'upcoming' | 'failed';

export interface StepItem {
  key: string;
  label: string;
  hint?: string;
  state: StepState;
}

const LOOK: Record<StepState, { word: string; icon: IconName; ring: string }> = {
  done: { word: 'Done', icon: 'tick', ring: 'border-positive bg-positive-soft text-positive' },
  current: { word: 'In progress', icon: 'queue', ring: 'border-accent bg-accent-soft text-accent-strong' },
  waiting: { word: 'Waiting for you', icon: 'wave', ring: 'border-review bg-review-soft text-review' },
  upcoming: { word: 'Next', icon: 'info', ring: 'border-line-strong bg-surface-sunken text-ink-soft' },
  failed: { word: 'Stopped', icon: 'cross', ring: 'border-pen bg-pen-soft text-pen' },
};

/**
 * Vertical stepper. Each step is a number, an icon, its name and a status word, so progress never relies on a spinner or on
 * colour. The current step has aria-current="step".
 */
export default function Stepper({ steps, label, className }: { steps: StepItem[]; label: string; className?: string }) {
  return (
    <ol aria-label={label} className={cx('m-0 list-none space-y-3 p-0', className)}>
      {steps.map((s, i) => {
        const l = LOOK[s.state];
        return (
          <li key={s.key} data-step={s.key} data-status={s.state} aria-current={s.state === 'current' || s.state === 'waiting' ? 'step' : undefined} className="flex items-start gap-3">
            <span aria-hidden="true" className={cx('grid h-9 w-9 shrink-0 place-items-center rounded-t-pill border-2', l.ring)}>
              <Icon name={l.icon} size={18} strokeWidth={3} />
            </span>
            <div className="min-w-0 pt-0.5">
              <p className="font-semibold text-ink">
                {i + 1}. {s.label} <span className="font-normal text-ink-soft">({l.word})</span>
              </p>
              {s.hint ? <p className="text-step--1 text-ink-soft">{s.hint}</p> : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
