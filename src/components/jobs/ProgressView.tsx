'use client';

import Link from 'next/link';
import { Job } from '@/types/marking';
import { ui } from '@/components/mypapers/ui';
import { STEPS, StepStatus, stepAnnouncement, stepStatuses } from './helpers';

const BADGE: Record<StepStatus, { text: string; tone: string; icon: string }> = {
  done: { text: 'Done', tone: 'border-positive bg-positive-soft text-positive', icon: '✓' },
  current: { text: 'In progress', tone: 'border-accent bg-accent-soft text-accent-strong', icon: '…' },
  waiting: { text: 'Waiting for you', tone: 'border-caution bg-caution-soft text-ink', icon: '!' },
  upcoming: { text: 'Next', tone: 'border-line-strong bg-surface-sunken text-ink-soft', icon: '·' },
  failed: { text: 'Stopped', tone: 'border-negative bg-negative-soft text-negative', icon: '×' },
};

/** Stepper over the six marking steps. Status is always text plus an icon, never colour alone. */
export default function ProgressView({ job }: { job: Job }) {
  const statuses = stepStatuses(job);
  const failed = job.state === 'FAILED';
  return (
    <div className="space-y-t-md">
      <h1 className={ui.h1}>{failed ? 'Marking did not finish' : 'Marking your paper'}</h1>
      {/* one polite live region: screen readers hear each step change */}
      <p role="status" aria-live="polite" className="text-step-0 text-ink" data-testid="live-status">
        {stepAnnouncement(job)}
      </p>
      {failed && (
        <div role="alert" className={ui.alertError}>
          <p className="font-medium">Sorry, something went wrong while marking your paper.</p>
          <p className="mt-t-2xs text-ink">Nothing was charged: your free paper or credits are back in your account. You can try again.</p>
          <p className="mt-t-xs flex flex-wrap gap-t-sm">
            <Link href={`/my-papers/${job.paperId}?step=mark`} className={ui.btnLink}>Try marking again</Link>
            <Link href="/my-papers" className={ui.btnLink}>Back to my papers</Link>
          </p>
        </div>
      )}
      <ol className={`${ui.card} space-y-t-sm`} aria-label="Marking steps">
        {STEPS.map((s, i) => {
          const b = BADGE[statuses[i]];
          return (
            <li key={s.key} aria-current={statuses[i] === 'current' ? 'step' : undefined} className="flex items-start gap-t-sm" data-step={s.key} data-status={statuses[i]}>
              <span aria-hidden="true" className={`grid h-8 w-8 shrink-0 place-items-center rounded-t-pill border text-step-0 font-semibold ${b.tone}`}>{b.icon}</span>
              <div>
                <p className="font-medium text-ink">{i + 1}. {s.label}</p>
                <p className={ui.muted}>{s.hint} <span className="font-medium">({b.text})</span></p>
              </div>
            </li>
          );
        })}
      </ol>
      {!failed && <p className={ui.muted}>This usually takes a few minutes. You can leave this page and come back; we will keep going.</p>}
    </div>
  );
}
