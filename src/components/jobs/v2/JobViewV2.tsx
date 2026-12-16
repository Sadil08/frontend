'use client';

import { useEffect, useState } from 'react';
import { Button, ButtonLink, Callout } from '@/ui/v2';
import { jobService } from '@/services/jobService';
import type { Job } from '@/types/marking';
import { notifyCreditsChanged } from '@/components/credits/events';
import StudentFrame from '@/components/v2student/StudentFrame';
import ProgressView from '../ProgressView';
import ReviewView from '../ReviewView';
import ResultV2 from './ResultV2';

/** A marking with no result: calm wording, never the raw error. The credit is back unless the student left it (FLOW-5). */
export function FailedJob({ paperId, errorCode }: { paperId?: string; errorCode?: string | null }) {
  const expired = errorCode === 'REVIEW_EXPIRED';
  return (
    <div className="flex flex-col gap-4" data-testid="job-failed">
      <h1 className="font-serif text-step-3 font-bold">Your result</h1>
      <Callout tone="pen" title="Marking did not finish">
        {expired
          ? 'Your answers were not confirmed in time, so nothing was scored. If we had already read them, that part stays paid for. You can start marking again.'
          : 'Something went wrong on our side while marking this paper, and nothing was scored. Your credit has been returned, so you can try again.'}
      </Callout>
      <div className="flex flex-wrap gap-3">
        {paperId ? <ButtonLink href={`/my-papers/${paperId}?step=mark`}>Try marking again</ButtonLink> : null}
        <ButtonLink href="/my-papers" variant="secondary">
          Back to my papers
        </ButtonLink>
      </div>
    </div>
  );
}

/**
 * v2 version of /jobs/[id]: polls the job (resumes after a refresh, backs off, pauses while hidden) and shows the v2 result
 * when it is DONE and the v2 failed state when it FAILED. Progress and review keep their current views until their v2
 * versions land (T-UI-6), inside the v2 shell.
 */
export default function JobViewV2({ jobId }: { jobId: string }) {
  const [job, setJob] = useState<Job | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const ac = new AbortController();
    setError(null);
    jobService
      .poll(jobId, { signal: ac.signal, intervalMs: 1500, backoff: 1.25, maxIntervalMs: 8000, onUpdate: setJob })
      .then((j) => {
        if (j.state === 'FAILED') notifyCreditsChanged();
      })
      .catch((e: Error) => {
        if (e.name !== 'AbortError') setError(e.message || 'Something went wrong.');
      });
    return () => ac.abort();
  }, [jobId, tick]);

  let body;
  if (!job) {
    body = error ? (
      <Callout tone="pen" title="We could not load this paper">
        {error}
        <div className="mt-3">
          <ButtonLink href="/my-papers" variant="secondary">
            Back to my papers
          </ButtonLink>
        </div>
      </Callout>
    ) : (
      <p role="status" className="py-10 text-center text-ink-soft">
        Loading...
      </p>
    );
  } else if (job.state === 'FAILED') {
    body = <FailedJob paperId={job.paperId} errorCode={job.errorCode} />;
  } else if (job.state === 'DONE') {
    body = <ResultV2 jobId={jobId} />;
  } else if (job.state === 'AWAITING_REVIEW') {
    body = (
      <ReviewView
        jobId={jobId}
        onSubmitted={() => {
          setJob({ ...job, state: 'RUNNING', step: 'SCHEME', stepIndex: 3 });
          setTick((t) => t + 1);
        }}
      />
    );
  } else {
    body = <ProgressView job={job} />;
  }

  return (
    <StudentFrame current="papers">
      {error && job ? (
        <Callout tone="caution" title="We lost the connection" className="mb-4">
          {error}
          <div className="mt-3">
            <Button variant="secondary" onClick={() => setTick((t) => t + 1)}>
              Keep checking
            </Button>
          </div>
        </Callout>
      ) : null}
      {body}
    </StudentFrame>
  );
}
