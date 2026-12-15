'use client';

import { Button, Card, Chip } from '@/ui/v2';
import { LinkButton as ButtonLink } from '@/components/v2student/legacy/LinkButton';
import type { BundleWorkPaper } from '@/services/bundleWorkService';

/** One paper of a bundle: answer it in the workspace, see the result, or try again while attempts are left. */
export function BundleWorkCard({ paper, busy, onStart }: { paper: BundleWorkPaper; busy: boolean; onStart: () => void }) {
  const left = Math.max(0, paper.maxAttempts - paper.attemptsUsed);
  const open = paper.current && paper.current.status !== 'MARKED' ? paper.current : null;
  const done = paper.marked.length > 0;
  const marking = open?.status === 'MARKING';
  const label = open ? (marking ? 'Open your paper' : 'Continue') : left > 0 ? (paper.attemptsUsed > 0 ? 'Try again' : 'Start') : 'No attempts left';
  return (
    <Card className="flex h-full flex-col gap-0 overflow-hidden !p-0" data-testid="bundle-work-card">
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex flex-wrap items-center gap-2">
          {done ? <Chip tone="positive">Marked</Chip> : null}
          {open ? <Chip tone="caution">{marking ? 'Being marked' : 'In progress'}</Chip> : null}
        </div>
        <h3 className="font-serif text-step-1 font-bold leading-snug text-ink [overflow-wrap:anywhere]">{paper.name}</h3>
        <p className="mt-auto flex flex-wrap justify-between gap-2 border-t border-line pt-2 text-step--1 text-ink-soft">
          <span>{paper.totalMarks ?? '?'} marks</span>
          <span className={left === 0 && !open ? 'font-semibold text-pen' : undefined}>{left}/{paper.maxAttempts} attempts left</span>
        </p>
      </div>
      <div className="flex flex-col gap-2 p-4 pt-0">
        <Button variant={open || paper.attemptsUsed === 0 ? 'primary' : 'secondary'} disabled={busy || (!open && left === 0)} onClick={onStart}>
          {label}
          <span className="v2-sr-only">: {paper.name}</span>
        </Button>
        {paper.marked.map((a, i) => (
          <ButtonLink key={a.jobId} variant="secondary" href={`/jobs/${a.jobId}`}>
            Attempt {i + 1}: {a.awarded}/{a.available}<span className="v2-sr-only"> result for {paper.name}</span>
          </ButtonLink>
        ))}
      </div>
    </Card>
  );
}
