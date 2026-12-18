'use client';

import { useState } from 'react';
import { Button, ButtonLink, Chip, MarginNote, MarkGlyph } from '@/ui/v2';
import type { Mistake } from '@/types/marking';
import MathText from '@/components/workspace/MathText';
import { crossCount, lostLabel, marksLost, TAG_LABEL } from './notebookModel';

/** One mistake: where it came from, what was lost, why it happened, and what to do (retry / open the marked paper). */
export default function MistakeCard({
  m,
  fixed,
  onRetry,
  onUnfix,
  onDelete,
}: {
  m: Mistake;
  fixed: boolean;
  onRetry: () => void;
  onUnfix: () => void;
  onDelete: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const lost = marksLost(m);
  const crosses = crossCount(lost);
  return (
    <article className="flex h-full flex-col gap-3 rounded-t-lg border border-line bg-surface-raised p-4" data-testid="mistake" data-fixed={fixed}>
      <header className="flex flex-wrap items-center gap-2">
        <h3 className="font-serif text-step-1 font-bold">Question {m.label}</h3>
        {fixed ? (
          <Chip tone="positive">Fixed</Chip>
        ) : (
          <Chip tone="pen">To fix</Chip>
        )}
        <Chip tone="neutral" icon={false}>
          {TAG_LABEL[m.tag] ?? m.tag}
        </Chip>
      </header>
      <p className="text-step--1 text-ink-soft">
        {m.topic}
        {m.board ? ` · ${m.board}` : ''}
      </p>
      <p className="flex flex-wrap items-center gap-1" role="img" aria-label={lostLabel(m)}>
        <span aria-hidden="true" className="flex items-center gap-0.5">
          {fixed ? <MarkGlyph kind="tick" seed={m.id} size={22} /> : Array.from({ length: crosses }, (_, i) => <MarkGlyph key={i} kind="cross" seed={`${m.id}-${i}`} size={20} />)}
        </span>
        <span aria-hidden="true" className="text-step-0 font-semibold tabular-nums">
          {fixed ? 'Recovered ' : ''}
          {lost > crosses ? `+${lost - crosses} ` : ''}
          {Math.round(lost * 100) / 100} {lost === 1 ? 'mark' : 'marks'}
        </span>
      </p>
      <div className="line-clamp-4 break-words text-step-0">
        <MathText text={m.questionText} />
      </div>
      {m.note ? <MarginNote seed={m.id}>{m.note}</MarginNote> : null}

      <div className="mt-auto flex flex-wrap items-center gap-2 pt-1">
        {fixed ? (
          <Button variant="secondary" onClick={onUnfix} aria-label={`Mark question ${m.label} as not fixed`}>
            Not fixed after all
          </Button>
        ) : (
          <Button onClick={onRetry} aria-label={`Retry question ${m.label}`}>
            Retry
          </Button>
        )}
        <ButtonLink href={`/jobs/${m.jobId}`} variant="quiet" aria-label={`See the marked paper for question ${m.label}`}>
          Marked paper
        </ButtonLink>
        {confirming ? (
          <span role="group" aria-label="Confirm delete" className="flex flex-wrap items-center gap-2">
            <span className="text-step-0">Delete this entry?</span>
            <Button variant="danger" onClick={onDelete}>
              Yes, delete
            </Button>
            <Button variant="secondary" onClick={() => setConfirming(false)}>
              Keep it
            </Button>
          </span>
        ) : (
          <Button variant="quiet" onClick={() => setConfirming(true)} aria-label={`Delete notebook entry for question ${m.label}`}>
            Delete
          </Button>
        )}
      </div>
    </article>
  );
}
