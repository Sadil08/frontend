'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { notifyCreditsChanged } from '@/components/credits/events';
import ResultV2 from '@/components/jobs/v2/ResultV2';
import { FailedJob } from '@/components/jobs/v2/JobViewV2';
import { jobService } from '@/services/jobService';
import type { Job } from '@/types/marking';
import { Callout } from '@/ui/v2/Callout';
import StudentShell from '../StudentShell';
import ProgressV2 from './ProgressV2';
import ReviewV2 from './ReviewV2';

/**
 * One page that follows a marking job: progress -> check what we read -> result. Same polling rules as the old screen
 * (it asks the server first, so a refresh or coming back from My uploads resumes; backs off; pauses while the tab is hidden).
 * Result and failed states come from the v2 result screen (T-UI-4).
 */
export default function JobViewV2({ jobId }: { jobId: string }) {
  return (
    <StudentShell>
      <Body jobId={jobId} />
    </StudentShell>
  );
}

function Body({ jobId }: { jobId: string }) {
  const [job, setJob] = useState<Job | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const ac = new AbortController();
    setError(null);
    jobService
      .poll(jobId, { signal: ac.signal, intervalMs: 1500, backoff: 1.25, maxIntervalMs: 8000, onUpdate: setJob })
      .then((j) => {
        if (j.state === 'FAILED') notifyCreditsChanged(); // the refund shows in the credit chip
      })
      .catch((e: Error) => {
        if (e.name !== 'AbortError') setError(e.message || 'Something went wrong.');
      });
    return () => ac.abort();
  }, [jobId, tick]);

  if (!job) {
    return error ? (
      <Callout tone="pen" title="We could not open this">
        {error}{' '}
        <Link href="/my-papers" className="v2-focus inline-flex min-h-[44px] items-center rounded-t-md font-semibold underline">Back to my uploads</Link>
      </Callout>
    ) : (
      <p role="status" className="text-step-0 text-ink-soft">Loading&hellip;</p>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {error ? (
        <Callout tone="caution" title="Lost touch for a moment">
          {error}{' '}
          <button type="button" className="v2-focus min-h-[44px] rounded-t-md font-semibold underline" onClick={() => setTick((t) => t + 1)}>Keep checking</button>
        </Callout>
      ) : null}
      {job.state === 'AWAITING_REVIEW' ? (
        <ReviewV2
          jobId={jobId}
          onSubmitted={() => {
            // the server moves the job on after PUT review; show progress straight away and poll again
            setJob({ ...job, state: 'RUNNING', step: 'SCHEME', stepIndex: 3 });
            setTick((t) => t + 1);
          }}
        />
      ) : job.state === 'DONE' ? (
        <ResultV2 jobId={jobId} />
      ) : job.state === 'FAILED' ? (
        <FailedJob paperId={job.paperId} errorCode={job.errorCode} />
      ) : (
        <ProgressV2 job={job} />
      )}
    </div>
  );
}
