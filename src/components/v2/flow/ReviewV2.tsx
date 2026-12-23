'use client';

import { useMemo, useRef, useState } from 'react';
import { applyChoice, doubtsLeft, doubtsLeftLabel, initialSpans, reviewImages, sortDoubtsFirst, type DoubtSpans } from '@/components/jobs/helpers';
import { useLoad } from '@/components/mypapers/useLoad';
import { resolveFileUrl } from '@/components/workspace/PaperViewer';
import { REVIEW_STEP_COPY } from '@/content/marketing';
import { JobNotWaitingError } from '@/services/apiErrors';
import { jobService } from '@/services/jobService';
import type { JobReview, ReviewDoubt, ReviewItem } from '@/types/marking';
import { Button } from '@/ui/v2/Button';
import { Callout } from '@/ui/v2/Callout';
import { Card } from '@/ui/v2/Card';
import { Chip } from '@/ui/v2/Chip';
import { Icon } from '@/ui/v2/icons';
import MathText from '@/components/workspace/MathText';
import { asMath, richPieces } from './reviewHighlight';
import { serverDate } from '@/utils/serverTime';

const MATH_KEYS = [
  { label: '√', name: 'Square root', insert: '$\\sqrt{}$', back: 2 },
  { label: 'a/b', name: 'Fraction', insert: '$\\frac{}{}$', back: 4 },
  { label: 'xⁿ', name: 'Power', insert: '$x^{}$', back: 2 },
  { label: 'xₙ', name: 'Subscript', insert: '$x_{}$', back: 2 },
  { label: '×', name: 'Times', insert: '$\\times$', back: 0 },
  { label: '÷', name: 'Divide', insert: '$\\div$', back: 0 },
  { label: 'Σ', name: 'Sum', insert: '$\\sum$', back: 0 },
  { label: 'π', name: 'Pi', insert: '$\\pi$', back: 0 },
];

interface Props {
  jobId: string;
  onSubmitted: () => void;
}

/**
 * "What we read". Readings with doubts come first, each as the student's own ink next to the transcript they can fix. The
 * wavy underline plus the violet "Needs review" chip mark a doubt (shape and word, not colour alone). On a phone-width shell
 * one reading is shown at a time with previous and next buttons; wider shells show the list.
 */
export default function ReviewV2({ jobId, onSubmitted }: Props) {
  const { data, loading, error, reload } = useLoad<JobReview>(() => jobService.getReview(jobId), [jobId]);
  if (loading && !data) return <p role="status" className="text-step-0 text-ink-soft">Loading what we read&hellip;</p>;
  if (error || !data) {
    return (
      <Callout tone="pen" title="We could not load your answers">
        {error ?? 'Something went wrong.'}{' '}
        <button type="button" className="v2-focus min-h-[44px] rounded-t-md font-semibold underline" onClick={reload}>Try again</button>
      </Callout>
    );
  }
  return <Form jobId={jobId} review={data} onSubmitted={onSubmitted} />;
}

function deadlineLine({ ifNotConfirmed, aiCredits }: JobReview): string {
  const lost = {
    PAPER_CREDIT: 'your free paper stays used',
    AI_CREDITS: `you pay ${aiCredits} credits for reading them, and the rest of what was held comes back`,
    BUNDLE_ATTEMPT: 'this marking attempt stays used',
    NOTHING: 'you will need to start marking again',
  }[ifNotConfirmed ?? 'NOTHING'];
  return `We have read your answers. Check them and send them to get your marks. If you do not, ${lost}.`;
}

function Form({ jobId, review, onSubmitted }: { jobId: string; review: JobReview; onSubmitted: () => void }) {
  // order is fixed on load (doubts first) so cards do not jump around while the student resolves them
  const ordered = useMemo(() => sortDoubtsFirst(review.items), [review.items]);
  const [transcripts, setTranscripts] = useState<Record<string, string>>(() => Object.fromEntries(review.items.map((i) => [i.questionId, i.transcript])));
  const [resolved, setResolved] = useState<Record<string, string>>({});
  const spans = useRef<Record<string, DoubtSpans>>(Object.fromEntries(review.items.map((i) => [i.questionId, initialSpans(i.transcript, i.doubts)])));
  const [notFound, setNotFound] = useState<Record<string, boolean>>({});
  const [active, setActive] = useState(0);
  const [fixOpen, setFixOpen] = useState<Record<string, boolean>>({});
  /** Put a snippet at the caret (or around the selection) in a reading's box, leaving the caret inside the braces. */
  const insertAtCursor = (qid: string, snippet: string, back = 0) => {
    const el = document.getElementById(`tr-${qid}`) as HTMLTextAreaElement | null;
    const cur = transcripts[qid] ?? '';
    const from = el?.selectionStart ?? cur.length;
    const to = el?.selectionEnd ?? from;
    setTranscripts((t) => ({ ...t, [qid]: cur.slice(0, from) + snippet + cur.slice(to) }));
    const caret = from + snippet.length - back;
    requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(caret, caret); });
  };
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const resolvedIds = useMemo(() => new Set(Object.keys(resolved)), [resolved]);
  const left = doubtsLeft(review.items, resolvedIds);
  const total = review.items.reduce((n, i) => n + i.doubts.length, 0);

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
        })),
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
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="font-serif text-step-4 font-bold text-ink">Check what we read</h1>
        <p className="mt-1 max-w-prose text-step-0 text-ink-soft">{REVIEW_STEP_COPY}</p>
      </div>

      {review.deadline ? (
        <Callout tone="info" title={`Confirm by ${serverDate(review.deadline).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}`}>
          <span data-testid="review-deadline">{deadlineLine(review)}</span>
        </Callout>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <p role="status" aria-live="polite" className="font-serif text-step-2 font-semibold text-ink" data-testid="doubts-left">{doubtsLeftLabel(left)}</p>
        {total === 0 ? (
          <Chip tone="positive">Nothing looked doubtful</Chip>
        ) : left === 0 ? (
          <Chip tone="positive">All doubts answered</Chip>
        ) : (
          <Chip tone="review">Needs review: {left} of {total}</Chip>
        )}
      </div>

      <ul className="m-0 flex list-none flex-col gap-4 p-0">
        {ordered.map((item, idx) => {
          const text = transcripts[item.questionId] ?? '';
          const open = item.doubts.filter((d) => !resolvedIds.has(d.id)).length;
          const images = reviewImages(item);
          const typed = images.length === 0; // nothing to compare the text with, so it is shown once, in the box
          return (
            <li key={item.questionId} className="fl-rv-item" data-active={idx === active} data-testid="review-item">
              <Card className="flex flex-col gap-4">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-serif text-step-2 font-semibold text-ink">Question {item.label}</h2>
                  {item.doubts.length === 0 ? (
                    <Chip tone="positive">Clear</Chip>
                  ) : open > 0 ? (
                    <Chip tone="review">Needs review: {open} {open === 1 ? 'doubt' : 'doubts'}</Chip>
                  ) : (
                    <Chip tone="positive">Doubts answered</Chip>
                  )}
                </div>

                <div className={typed ? 'flex flex-col gap-4' : 'grid gap-4 md:grid-cols-2'}>
                  {typed ? null : (
                    <div>
                      <p className="mb-1 text-step--1 font-semibold text-ink-soft">Your answer</p>
                      <div className="flex flex-col gap-2">
                        {images.map((u, n, all) => (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            key={u}
                            src={resolveFileUrl(u)}
                            alt={`Your answer to question ${item.label}${all.length > 1 ? `, page ${n + 1} of ${all.length}` : ''}`}
                            className="w-full rounded-t-md border border-line bg-paper"
                          />
                        ))}
                      </div>
                    </div>
                  )}
                  <div className="flex flex-col gap-2">
                    {typed && item.doubts.length === 0 ? null : (
                      <>
                        <p className="text-step--1 font-semibold text-ink-soft">What we read</p>
                        <p className="min-h-[3rem] whitespace-pre-wrap break-words rounded-t-md border border-line bg-surface-sunken p-3 text-step-0 text-ink" data-testid="reading-preview">
                          {richPieces(text, spans.current[item.questionId] ?? {}, resolvedIds).map((s, i) => {
                            const body = s.kind === 'math' ? <MathText text={s.display ? `$$${s.value}$$` : `$${s.value}$`} /> : s.value;
                            return s.doubtId ? (
                              <span key={i} className="fl-doubt" data-resolved={!!s.resolved}>
                                {body}
                                <span className="v2-sr-only">{s.resolved ? ' (resolved)' : ' (doubtful reading)'}</span>
                              </span>
                            ) : (
                              <span key={i}>{body}</span>
                            );
                          })}
                        </p>
                      </>
                    )}
                    {typed ? (
                      <label htmlFor={`tr-${item.questionId}`} className="text-step-0 font-semibold text-ink">Your typed answer</label>
                    ) : (
                      <div>
                        <Button variant="secondary" aria-expanded={!!fixOpen[item.questionId]} onClick={() => setFixOpen((o) => ({ ...o, [item.questionId]: !o[item.questionId] }))}>
                          {fixOpen[item.questionId] ? 'Done fixing' : 'Something wrong? Fix it'}
                        </Button>
                      </div>
                    )}
                    <div hidden={!typed && !fixOpen[item.questionId]} className="flex flex-col gap-2">
                      {typed ? null : <label htmlFor={`tr-${item.questionId}`} className="text-step-0 font-semibold text-ink">Fix it here if it is wrong</label>}
                      <div className="flex flex-wrap gap-2" role="group" aria-label="Insert a symbol">
                        {MATH_KEYS.map((k) => (
                          <Button key={k.label} variant="secondary" className="min-w-[44px]" aria-label={k.name} onClick={() => insertAtCursor(item.questionId, k.insert, k.back)}>
                            {k.label}
                          </Button>
                        ))}
                      </div>
                      <textarea
                        id={`tr-${item.questionId}`}
                        className="v2-focus min-h-[8rem] w-full rounded-t-sm border border-line-strong bg-surface-sunken p-3 font-mono text-[16px] text-ink"
                        value={text}
                        onChange={(e) => setTranscripts((t) => ({ ...t, [item.questionId]: e.target.value }))}
                      />
                      {typed ? null : <p className="m-0 text-step--1 text-ink-soft">Maths goes between dollar signs, like $x^2$. The box above shows how it will look.</p>}
                    </div>
                    {typed && /[$\\]/.test(text) ? (
                      <p className="m-0 rounded-t-md border border-line bg-surface-sunken p-3 text-step-0 text-ink" data-testid="typed-preview"><MathText text={text} /></p>
                    ) : null}
                  </div>
                </div>

                {item.doubts.length > 0 ? (
                  <ul className="m-0 flex list-none flex-col gap-3 p-0" aria-label={`Doubts for question ${item.label}`}>
                    {item.doubts.map((d) => (
                      <DoubtRow key={d.id} doubt={d} chosen={resolved[d.id]} missing={!!notFound[d.id]} onChoose={(c) => resolve(item, d, c)} />
                    ))}
                  </ul>
                ) : null}
              </Card>
            </li>
          );
        })}
      </ul>

      {/* phone-width shells: previous / next, one reading per screen */}
      <div className="fl-rv-nav items-center justify-between gap-2" data-testid="rv-nav">
        <Button variant="secondary" disabled={active === 0} onClick={() => setActive((a) => Math.max(0, a - 1))} aria-label="Previous reading">Previous</Button>
        <p className="m-0 text-center text-step--1 text-ink-soft" aria-live="polite">Reading {active + 1} of {ordered.length}</p>
        <Button variant="secondary" disabled={active >= ordered.length - 1} onClick={() => setActive((a) => Math.min(ordered.length - 1, a + 1))} aria-label="Next reading">Next</Button>
      </div>

      {left > 0 ? (
        <Callout tone="caution" title={`${left === 1 ? '1 doubt is' : `${left} doubts are`} not answered`}>
          Anything you leave open is marked as unclear, which may cost you marks. You only get marked on what you confirm.
        </Callout>
      ) : null}
      {error ? <Callout tone="pen" title="Not sent">{error}</Callout> : null}
      <div>
        <Button size="lg" onClick={() => void submit()} loading={busy} loadingLabel="Sending">
          {left === 0 ? 'Looks right, mark it' : 'Mark what I confirmed'}
        </Button>
      </div>
    </div>
  );
}

function DoubtRow({ doubt, chosen, missing, onChoose }: { doubt: ReviewDoubt; chosen?: string; missing?: boolean; onChoose: (c: string) => void }) {
  const [free, setFree] = useState('');
  const done = chosen !== undefined;
  return (
    <li className="flex flex-col gap-2 rounded-t-md border border-review bg-review-soft p-3" data-testid="doubt" data-resolved={done}>
      <p className="flex items-start gap-2 font-semibold text-review">
        <Icon name="wave" size={20} strokeWidth={2.5} className="mt-0.5 shrink-0" />
        <span className="min-w-0">{doubt.prompt}</span>
      </p>
      <div className="flex flex-wrap gap-2" role="group" aria-label={doubt.prompt}>
        {doubt.options.map((o) => (
          <Button key={o} variant={chosen === o ? 'primary' : 'secondary'} aria-pressed={chosen === o} className="min-w-[44px]" onClick={() => onChoose(o)}>
            <MathText text={asMath(o)} />
          </Button>
        ))}
      </div>
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-[12rem] flex-1">
          <label htmlFor={`free-${doubt.id}`} className="text-step--1 font-semibold text-ink">Or type what it says</label>
          <input id={`free-${doubt.id}`} className="v2-focus min-h-[44px] w-full rounded-t-sm border border-line-strong bg-surface-raised px-3 text-[16px] text-ink" value={free} onChange={(e) => setFree(e.target.value)} />
        </div>
        <Button variant="secondary" disabled={!free.trim()} onClick={() => onChoose(free.trim())}>Use this</Button>
      </div>
      {missing ? <p className="text-step--1 font-semibold text-pen" role="alert">We could not find that spot in the text any more. Fix it in the box above yourself.</p> : null}
      {done ? <p className="flex items-center gap-1 text-step--1 font-semibold text-positive" role="status"><Icon name="tick" size={14} strokeWidth={3} />Resolved: <MathText text={asMath(chosen)} /></p> : null}
    </li>
  );
}
