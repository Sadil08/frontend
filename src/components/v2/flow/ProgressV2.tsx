import Link from 'next/link';
import { STEPS, stepAnnouncement, stepStatuses } from '@/components/jobs/helpers';
import type { Job } from '@/types/marking';
import { ButtonLink } from '@/ui/v2/Button';
import { Callout } from '@/ui/v2/Callout';
import { Card } from '@/ui/v2/Card';
import Stepper, { type StepItem } from './Stepper';
import { serverMs } from '@/utils/serverTime';

/** A job that has not changed for this long is "slow": we say so and keep going. Never an error by itself. */
export const SLOW_AFTER_MS = 3 * 60 * 1000;

export function isSlow(job: Pick<Job, 'state' | 'updatedAt'>, now: number): boolean {
  if (job.state !== 'RUNNING' && job.state !== 'QUEUED') return false;
  const t = serverMs(job.updatedAt);
  return Number.isFinite(t) && now - t > SLOW_AFTER_MS;
}

export function progressSteps(job: Pick<Job, 'state' | 'step' | 'stepIndex'>): StepItem[] {
  const st = stepStatuses(job);
  return STEPS.map((s, i) => ({ key: s.key, label: s.label, hint: s.hint, state: st[i] }));
}

/**
 * Marking progress: a stepper with a word and an icon per step, one polite live announcement, and the plain message that
 * leaving is fine. There is no spinner. The job keeps running on the server and My uploads links back here.
 */
export default function ProgressV2({ job, now = Date.now() }: { job: Job; now?: number }) {
  const failed = job.state === 'FAILED';
  const slow = isSlow(job, now);
  return (
    <div className="flex max-w-3xl flex-col gap-4" data-testid="progress-v2">
      <h1 className="font-serif text-step-4 font-bold text-ink">{failed ? 'Marking did not finish' : 'Marking your paper'}</h1>
      <p role="status" aria-live="polite" className="text-step-1 text-ink" data-testid="live-status">
        {job.state === 'QUEUED' && !job.stepIndex ? 'Waiting to start. You are in the queue.' : stepAnnouncement(job)}
      </p>

      {failed ? (
        <Callout tone="pen" title="Something went wrong while marking your paper">
          <p>Nothing was charged: your free paper or credits are back in your account. You can try again.</p>
          <p className="mt-2 flex flex-wrap gap-2">
            <ButtonLink href={`/my-papers/${job.paperId}?step=mark`} size="md">Try marking again</ButtonLink>
            <ButtonLink href="/my-papers" variant="secondary">Back to my uploads</ButtonLink>
          </p>
        </Callout>
      ) : null}

      <Card>
        <Stepper label="Marking steps" steps={progressSteps(job)} />
      </Card>

      {slow ? (
        <Callout tone="caution" title="This is taking longer than usual">
          Nothing is wrong that we can see. You can leave this page; we keep going and it will be waiting under My uploads.
        </Callout>
      ) : null}

      {failed ? null : (
        <p className="text-step-0 text-ink-soft">
          This usually takes a few minutes. You can leave this page and come back: marking carries on, and you will find it under{' '}
          <Link data-inline-link href="/my-papers" className="v2-focus rounded-t-sm font-semibold text-accent underline">My uploads</Link>.
        </p>
      )}
    </div>
  );
}
