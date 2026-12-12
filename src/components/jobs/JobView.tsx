'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { jobService } from '@/services/jobService';
import { Job } from '@/types/marking';
import { notifyCreditsChanged } from '@/components/credits/events';
import { ui } from '@/components/mypapers/ui';
import ProgressView from './ProgressView';
import ReviewView from './ReviewView';
import ResultView from './ResultView';

/**
 * One page that follows a marking job: progress -> review -> result.
 * Polling resumes after a refresh (it starts by asking the server), backs off, and pauses while the tab is hidden.
 */
export default function JobView({ jobId }: { jobId: string }) {
  const [job, setJob] = useState<Job | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const ac = new AbortController();
    setError(null);
    jobService
      .poll(jobId, { signal: ac.signal, intervalMs: 1500, backoff: 1.25, maxIntervalMs: 8000, onUpdate: setJob })
      .then((j) => {
        if (j.state === 'FAILED') notifyCreditsChanged(); // the refund shows in the header chip
      })
      .catch((e: Error) => {
        if (e.name !== 'AbortError') setError(e.message || 'Something went wrong.');
      });
    return () => ac.abort();
  }, [jobId, tick]);

  if (!job) {
    return error ? (
      <div role="alert" className={ui.alertError}>
        {error} <Link href="/my-papers" className={ui.btnLink}>Back to my papers</Link>
      </div>
    ) : (
      <p className={ui.muted} role="status">Loading...</p>
    );
  }

  return (
    <div className="space-y-t-md">
      {error && (
        <div role="alert" className={ui.alertWarn}>
          {error} <button type="button" className={ui.btnLink} onClick={() => setTick((t) => t + 1)}>Keep checking</button>
        </div>
      )}
      {job.state === 'AWAITING_REVIEW' ? (
        <ReviewView
          jobId={jobId}
          onSubmitted={() => {
            // the server moves the job on after PUT review; show progress straight away and poll again
            setJob({ ...job, state: 'RUNNING', step: 'SCHEME', stepIndex: 3 });
            setTick((t) => t + 1);
          }}
        />
      ) : job.state === 'DONE' ? (
        <ResultView jobId={jobId} />
      ) : (
        <ProgressView job={job} />
      )}
    </div>
  );
}
