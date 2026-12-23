'use client';

import Link from 'next/link';
import { useMemo } from 'react';
import { useLoad } from '@/components/mypapers/useLoad';
import { freePaperWord } from '@/components/credits/v2/creditsModel';
import { creditService } from '@/services/creditService';
import { mistakeService } from '@/services/mistakeService';
import { myPaperService } from '@/services/myPaperService';
import type { MyPaperSummary } from '@/types/marking';
import { ButtonLink } from '@/ui/v2/Button';
import { Callout } from '@/ui/v2/Callout';
import { Card } from '@/ui/v2/Card';
import BundlesCard from './BundlesCard';
import StatusChipV2, { displayStatus, nextAction } from './status';
import StudentShell from '../StudentShell';

/** The paper to pick up: anything waiting on the student first, then the most recent unfinished one, then the latest. */
export function pickResume(papers: MyPaperSummary[]): MyPaperSummary | null {
  if (papers.length === 0) return null;
  const rank = (p: MyPaperSummary) => (p.latestJobState === 'AWAITING_REVIEW' ? 0 : p.status === 'MARKING' ? 1 : p.status === 'READY' ? 2 : p.status === 'READING' || p.status === 'DRAFT' ? 3 : 4);
  return [...papers].sort((a, b) => rank(a) - rank(b) || b.createdAt.localeCompare(a.createdAt))[0];
}

export default function StartV2() {
  return (
    <StudentShell>
      <StartBody />
    </StudentShell>
  );
}

function StartBody() {
  const papers = useLoad<MyPaperSummary[]>(() => myPaperService.list());
  const credits = useLoad(() => creditService.getCredits());
  const mistakes = useLoad(() => mistakeService.list().catch(() => []));
  const resume = useMemo(() => (papers.data ? pickResume(papers.data) : null), [papers.data]);
  const balance = credits.data?.paperCredits;
  const owned = Math.floor(credits.data?.aiCredits ?? 0);
  const isNew = !!papers.data && papers.data.length === 0;

  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-serif text-step-4 font-bold text-ink">Start</h1>

      {papers.error ? (
        <Callout tone="pen" title="We could not load your papers">
          {papers.error}{' '}
          <button type="button" className="v2-focus min-h-[44px] rounded-t-md font-semibold underline" onClick={papers.reload}>Try again</button>
        </Callout>
      ) : null}

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {/* Resume / first paper */}
        <Card className="flex flex-col gap-3 md:col-span-2 lg:col-span-2" role="group" aria-labelledby="resume-h">
          {papers.loading && !papers.data ? (
            <p role="status" className="text-step-0 text-ink-soft">Loading your papers&hellip;</p>
          ) : resume ? (
            <>
              <h2 id="resume-h" className="font-serif text-step-2 font-semibold text-ink">Pick up where you left off</h2>
              <div className="flex flex-wrap items-center gap-2">
                <p className="min-w-0 break-words font-serif text-step-1 text-ink">{resume.title}</p>
                <StatusChipV2 status={displayStatus(resume)} />
              </div>
              <p className="text-step--1 text-ink-soft">{resume.board} &middot; {resume.questionCount} question{resume.questionCount === 1 ? '' : 's'}</p>
              <div className="flex flex-wrap gap-2">
                <ButtonLink href={nextAction(resume).href} size="lg">{nextAction(resume).label}</ButtonLink>
                <ButtonLink href="/my-papers" variant="secondary" size="lg">All my uploads</ButtonLink>
              </div>
            </>
          ) : (
            <>
              <h2 id="resume-h" className="font-serif text-step-2 font-semibold text-ink">{isNew ? 'Mark your first paper' : 'Mark a paper'}</h2>
              <p className="text-step-0 text-ink-soft">
                Upload a past paper as photos or a PDF, answer it, check what we read, and see every mark explained against the scheme.
                {balance && balance > 0 ? ' You have a free paper to use.' : ''}
              </p>
              <div>
                <ButtonLink href="/my-papers/new" size="lg">Upload a paper</ButtonLink>
              </div>
            </>
          )}
        </Card>

        {/* Credits */}
        <Card className="flex flex-col gap-2" role="group" aria-labelledby="credits-h" data-testid="credits-card">
          <h2 id="credits-h" className="text-step-0 font-semibold text-ink-soft">Credits</h2>
          {credits.loading && credits.data === null ? (
            <p role="status" className="text-step-0 text-ink-soft">Checking&hellip;</p>
          ) : credits.error || balance === undefined ? (
            <p className="text-step-0 text-ink-soft">We could not load your credits.{' '}
              <button type="button" className="v2-focus min-h-[44px] rounded-t-md font-semibold text-accent underline" onClick={credits.reload}>Try again</button>
            </p>
          ) : (
            <>
              <p className="font-serif text-step-4 font-bold tabular-nums text-ink" data-testid="credit-balance">{owned}</p>
              <p className="text-step--1 text-ink-soft">
                {balance > 0 ? `Plus ${freePaperWord(balance)}. ` : ''}Uploading and reading the questions is free.{' '}
                <Link href="/wallet" className="v2-focus rounded-t-sm text-accent underline">Get credits</Link>
              </p>
            </>
          )}
        </Card>

        {/* Mark a paper (when there is also a resume card) */}
        {resume ? (
          <Card className="flex flex-col gap-2" role="group" aria-labelledby="mark-h">
            <h2 id="mark-h" className="font-serif text-step-1 font-semibold text-ink">Mark another paper</h2>
            <p className="text-step-0 text-ink-soft">Upload a past paper. We will show the cost before you confirm.</p>
            <div className="mt-auto pt-1">
              <ButtonLink href="/my-papers/new" variant="secondary">Upload a paper</ButtonLink>
            </div>
          </Card>
        ) : null}

        {/* Notebook */}
        <Card className="flex flex-col gap-2" role="group" aria-labelledby="nb-h">
          <h2 id="nb-h" className="font-serif text-step-1 font-semibold text-ink">Notebook</h2>
          {mistakes.data && mistakes.data.length > 0 ? (
            <p className="text-step-0 text-ink">
              <span className="font-serif text-step-3 font-bold tabular-nums">{mistakes.data.length}</span>{' '}
              {mistakes.data.length === 1 ? 'mistake' : 'mistakes'} saved to practise.
            </p>
          ) : (
            <p className="text-step-0 text-ink-soft">Lost marks you save from a result will collect here, tagged by cause and topic.</p>
          )}
          <div className="mt-auto pt-1">
            <ButtonLink href="/notebook" variant="secondary">Open notebook</ButtonLink>
          </div>
        </Card>

        <BundlesCard />
      </div>

      {balance !== undefined && balance <= 0 && owned <= 0 ? (
        <Callout tone="caution" title="You have no credits left">
          You can still upload a paper and let us read its questions for free. Marking it needs credits.
        </Callout>
      ) : null}

      <p className="text-step--1 text-ink-soft">
        Your papers are private to you. Photos of your papers are deleted after 90 days; pictures you save in a notepad stay until you remove them.{' '}
        <Link data-inline-link href="/privacy" className="v2-focus rounded-t-sm text-accent underline">Privacy promise</Link>
      </p>
    </div>
  );
}
