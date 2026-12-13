'use client';

import { useMemo, useRef, useState } from 'react';
import { jobService } from '@/services/jobService';
import { JobReview, ReviewDoubt, ReviewItem } from '@/types/marking';
import { resolveFileUrl } from '@/components/workspace/PaperViewer';
import { useLoad } from '@/components/mypapers/useLoad';
import { ui } from '@/components/mypapers/ui';
import { JobNotWaitingError } from '@/services/apiErrors';
import { DoubtSpans, applyChoice, doubtsLeft, doubtsLeftLabel, initialSpans, reviewImages, sortDoubtsFirst } from './helpers';

interface Props {
  jobId: string;
  onSubmitted: () => void;
}

export default function ReviewView({ jobId, onSubmitted }: Props) {
  const { data, loading, error, reload } = useLoad<JobReview>(() => jobService.getReview(jobId), [jobId]);
  if (loading && !data) return <p className={ui.muted} role="status">Loading what we read...</p>;
  if (error || !data) {
    return (
      <div role="alert" className={ui.alertError}>
        {error ?? 'We could not load your answers.'} <button type="button" className={ui.btnLink} onClick={reload}>Try again</button>
      </div>
    );
  }
  return <ReviewForm jobId={jobId} review={data} onSubmitted={onSubmitted} />;
}

function ReviewForm({ jobId, review, onSubmitted }: { jobId: string; review: JobReview; onSubmitted: () => void }) {
  // order is fixed on load (doubts first) so cards do not jump around while the student resolves them
  const ordered = useMemo(() => sortDoubtsFirst(review.items), [review.items]);
  const [transcripts, setTranscripts] = useState<Record<string, string>>(() =>
    Object.fromEntries(review.items.map((i) => [i.questionId, i.transcript]))
  );
  const [resolved, setResolved] = useState<Record<string, string>>({});
  // where each doubt sits in its transcript; a second pick replaces the first choice, not the original snippet
  const spans = useRef<Record<string, DoubtSpans>>(
    Object.fromEntries(review.items.map((i) => [i.questionId, initialSpans(i.transcript, i.doubts)]))
  );
  const [notFound, setNotFound] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const resolvedIds = useMemo(() => new Set(Object.keys(resolved)), [resolved]);
  const left = doubtsLeft(review.items, resolvedIds);

  function resolve(item: ReviewItem, d: ReviewDoubt, choice: string) {
    const cur = transcripts[item.questionId] ?? item.transcript;
    const res = applyChoice(cur, spans.current[item.questionId] ?? {}, d.id, choice);
    spans.current[item.questionId] = res.spans;
    setNotFound((n) => ({ ...n, [d.id]: !res.found }));
    if (res.found) setTranscripts((t) => ({ ...t, [item.questionId]: res.transcript }));
    // a doubt counts as resolved only when what the student picked is really in the text that gets marked
    setResolved((r) => (res.found ? { ...r, [d.id]: choice } : r));
  }

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      await jobService.submitReview(
        jobId,
        review.items.map((i) => ({
          questionId: i.questionId,
          transcript: transcripts[i.questionId] ?? i.transcript,
          resolvedDoubtIds: i.doubts.filter((d) => resolvedIds.has(d.id)).map((d) => d.id),
        }))
      );
      onSubmitted();
    } catch (e) {
      if (e instanceof JobNotWaitingError) {
        onSubmitted(); // already sent (another tab or a double tap): show where the job is now
        return;
      }
      setError((e as Error).message || 'Something went wrong. Please try again.');
      setBusy(false);
    }
  }

  return (
    <div className="space-y-t-md">
      <div>
        <h1 className={ui.h1}>Check what we read</h1>
        <p className={ui.muted}>Compare each answer with the text we read. Fix anything that is wrong; this is what gets marked.</p>
      </div>
      <p role="status" aria-live="polite" className="text-step-1 font-semibold text-ink" data-testid="doubts-left">{doubtsLeftLabel(left)}</p>

      <ul className="space-y-t-md">
        {ordered.map((item) => (
          <li key={item.questionId} className={ui.card} data-testid="review-item">
            <h2 className={ui.h2}>Question {item.label}</h2>
            <div className="mt-t-sm grid gap-t-md md:grid-cols-2">
              <div>
                <p className={ui.label}>Your answer</p>
                {reviewImages(item).length > 0 ? (
                  <div className="space-y-t-xs">
                    {reviewImages(item).map((u, n, all) => (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img key={u} src={resolveFileUrl(u)} alt={`Your answer to question ${item.label}${all.length > 1 ? `, page ${n + 1} of ${all.length}` : ''}`} className="w-full rounded-t-md border border-line bg-surface-sunken" />
                    ))}
                  </div>
                ) : (
                  <p className={ui.muted}>This answer was typed, so there is no image.</p>
                )}
              </div>
              <div>
                <label htmlFor={`tr-${item.questionId}`} className={ui.label}>What we read (you can edit it)</label>
                <textarea
                  id={`tr-${item.questionId}`}
                  className={`${ui.input} min-h-[10rem] font-mono`}
                  value={transcripts[item.questionId] ?? ''}
                  onChange={(e) => setTranscripts((t) => ({ ...t, [item.questionId]: e.target.value }))}
                />
              </div>
            </div>
            {item.doubts.length > 0 && (
              <ul className="mt-t-md space-y-t-sm" aria-label={`Doubts for question ${item.label}`}>
                {item.doubts.map((d) => (
                  <DoubtRow key={d.id} doubt={d} chosen={resolved[d.id]} missing={!!notFound[d.id]} onChoose={(c) => resolve(item, d, c)} />
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>

      {left > 0 && (
        <p className={ui.alertWarn} role="note">
          {left === 1 ? '1 doubt is' : `${left} doubts are`} not answered. Anything you leave open is marked as unclear, which may cost you marks.
        </p>
      )}
      {error && <p className={ui.alertError} role="alert">{error}</p>}
      <button type="button" className={ui.btnPrimary} onClick={() => void submit()} disabled={busy}>
        {busy ? 'Sending…' : 'Looks right, mark it'}
      </button>
    </div>
  );
}

function DoubtRow({ doubt, chosen, missing, onChoose }: { doubt: ReviewDoubt; chosen?: string; missing?: boolean; onChoose: (c: string) => void }) {
  const [free, setFree] = useState('');
  const done = chosen !== undefined;
  return (
    <li className="rounded-t-md border border-caution bg-caution-soft p-t-sm" data-testid="doubt" data-resolved={done}>
      <p className="font-medium text-ink">{doubt.prompt}</p>
      <div className="mt-t-xs flex flex-wrap gap-t-xs" role="group" aria-label={doubt.prompt}>
        {doubt.options.map((o) => (
          <button key={o} type="button" aria-pressed={chosen === o} className={chosen === o ? ui.btnPrimary : ui.btnSecondary} onClick={() => onChoose(o)}>
            {o}
          </button>
        ))}
      </div>
      <div className="mt-t-xs flex flex-wrap items-end gap-t-xs">
        <div className="min-w-[12rem] flex-1">
          <label htmlFor={`free-${doubt.id}`} className={ui.label}>Or type what it says</label>
          <input id={`free-${doubt.id}`} className={ui.input} value={free} onChange={(e) => setFree(e.target.value)} />
        </div>
        <button type="button" className={ui.btnSecondary} disabled={!free.trim()} onClick={() => onChoose(free.trim())}>Use this</button>
      </div>
      {missing && <p className="mt-t-xs text-step--1 text-negative" role="alert">We could not find that spot in the text any more. Fix it in the box above yourself.</p>}
      {done && <p className="mt-t-xs text-step--1 text-positive" role="status">{'✓'} Resolved: {chosen}</p>}
    </li>
  );
}
