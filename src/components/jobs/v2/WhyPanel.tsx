'use client';

import { Chip, MarkGlyph, MarginNote } from '@/ui/v2';
import type { QuestionResult } from '@/types/marking';
import MathText from '@/components/workspace/MathText';
import { formatMarks, marksLost } from '../helpers';
import AddToNotebook from './AddToNotebook';
import NoteFromQuestion from './NoteFromQuestion';
import ExplainQuestion from '@/components/video/ExplainQuestion';
import { useVideoOn } from '@/services/featureService';
import { flagNotes, questionStatus, resolveLines, STATUS_WORD } from './resultModel';
import { codeMeaning } from '@/ui/v2/pen/glyphs';

/** Lesson steps that point at a real reason; anything else from the server is ignored. */
function lessonSteps(q: QuestionResult) {
  return (q.lesson?.steps ?? []).filter((s) => Number.isInteger(s.reason) && s.reason >= 0 && s.reason < q.reasons.length && s.wrong && s.fix);
}

const STATUS_CHIP = { 'not-submitted': 'neutral', full: 'positive', partial: 'pen', none: 'pen' } as const;

/** "Why this mark": scheme lines with a verdict each, the reasons, feedback, notes and the add-to-notebook action. */
export default function WhyPanel({ q, jobId, saved, onSaved, headingId, paperId, notebookOpen = false }: { q: QuestionResult; jobId: string; saved: boolean; onSaved: () => void; headingId: string; paperId?: number; notebookOpen?: boolean }) {
  const videoOn = useVideoOn();
  const status = questionStatus(q);
  const { lines, source } = resolveLines(q);
  const notes = flagNotes(q.flags);
  const lost = marksLost(q);
  const skipped = status === 'not-submitted';
  return (
    <div className="flex flex-col gap-4" data-testid="why-panel">
      <div>
        <h2 id={headingId} tabIndex={-1} className="font-serif text-step-2 font-semibold outline-none focus-visible:outline-2">
          Question {q.label}
        </h2>
        <p className="mt-1 flex flex-wrap items-center gap-2">
          {skipped ? null : (
            <span className="font-serif text-step-2 font-bold tabular-nums" role="img" aria-label={`${q.awarded} out of ${q.max} marks`}>
              {formatMarks(q.awarded, q.max)}
            </span>
          )}
          <Chip tone={STATUS_CHIP[status]} icon={skipped ? 'info' : status === 'full' ? 'tick' : 'cross'}>
            {STATUS_WORD[status]}
          </Chip>
        </p>
        {skipped ? <p className="mt-2 text-ink-soft">You did not submit an answer to this question, so it is left out of your total instead of counting as zero.</p> : null}
      </div>

      {notes.length > 0 ? (
        <ul className="flex flex-col gap-2" aria-label="Notes on this mark">
          {notes.map((n) => (
            <li key={n.code}>
              <Chip tone={n.kind === 'review' ? 'review' : 'neutral'} icon={n.kind === 'review' ? 'wave' : 'info'} className="max-w-full whitespace-normal">
                <span data-testid="flag"><MathText text={n.text} /></span>
              </Chip>
            </li>
          ))}
        </ul>
      ) : null}

      {q.schemeLines.length > 0 ? (
        <section aria-label="Mark scheme" className="flex flex-col gap-2">
          <h3 className="text-step-0 font-semibold">Mark scheme</h3>
          {lines.length > 0 ? (
            <ul className="flex flex-col gap-2" data-testid="scheme-lines">
              {lines.map((l, i) => (
                <li key={`${l.code}-${i}`} className="flex gap-3 rounded-t-md border border-line bg-surface-sunken p-2">
                  <MarkGlyph kind={l.state === 'awarded' ? 'tick' : 'cross'} seed={`${q.questionId}-${i}`} size={22} className="mt-0.5" />
                  <div className="min-w-0">
                    <p className="font-semibold">
                      {l.code} <span className="font-normal text-ink-soft">({codeMeaning(l.code as string)})</span>{' '}
                      <span className={l.state === 'awarded' ? 'text-positive' : 'text-pen'}>{l.state === 'awarded' ? 'Earned' : 'Lost'}</span>
                    </p>
                    <p className="break-words">
                      <MathText text={l.text} />
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <ul className="list-disc pl-5" data-testid="scheme-lines">
              {q.schemeLines.map((x, i) => (
                <li key={i} className="break-words">
                  <MathText text={x} />
                </li>
              ))}
            </ul>
          )}
          {source === 'order' ? (
            <p className="text-step--1 text-ink-soft" data-testid="inferred-note">
              We could not tell exactly which lines you earned, so they follow the order of the scheme. Check the reasons below.
            </p>
          ) : null}
        </section>
      ) : null}

      {lessonSteps(q).length > 0 ? (
        <section aria-label="How to get these marks" className="flex flex-col gap-3" data-testid="lesson">
          <h3 className="text-step-0 font-semibold">How to get {lessonSteps(q).length === 1 ? 'this mark' : 'these marks'} back</h3>
          <ol className="flex flex-col gap-3">
            {lessonSteps(q).map((st) => (
              <li key={st.reason} className="rounded-md border border-line bg-surface-sunken p-3">
                <p className="text-step--1 font-semibold text-ink-soft">
                  <MathText text={q.reasons[st.reason]} />
                </p>
                <p className="mt-2 break-words">
                  <span className="font-semibold">What went wrong: </span>
                  <MathText text={st.wrong} />
                </p>
                <p className="mt-2 break-words">
                  <span className="font-semibold">How to do it: </span>
                  <MathText text={st.fix} />
                </p>
              </li>
            ))}
          </ol>
          {q.lesson?.remember ? (
            <p className="break-words rounded-md border border-line p-3" data-testid="remember">
              <span className="font-semibold">Remember: </span>
              <MathText text={q.lesson.remember} />
            </p>
          ) : null}
        </section>
      ) : null}

      {q.reasons.length > 0 ? (
        <section aria-label="Why" className="flex flex-col gap-1">
          <h3 className="text-step-0 font-semibold">Why</h3>
          <ul className="list-disc pl-5">
            {q.reasons.map((x, i) => (
              <li key={i} className="break-words">
                <MathText text={x} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {q.feedback ? (
        <MarginNote seed={q.questionId}>
          <MathText text={q.feedback} />
        </MarginNote>
      ) : null}

      {!skipped && lost > 0 && paperId !== undefined && videoOn ? (
        <ExplainQuestion paperId={paperId} questionId={Number(q.questionId)} notes="" jobId={jobId} />
      ) : null}

      {!skipped && lost > 0 && paperId !== undefined ? <NoteFromQuestion q={q} paperId={paperId} /> : null}

      {!skipped && lost > 0 ? <AddToNotebook jobId={jobId} questionId={q.questionId} label={q.label} saved={saved} onSaved={onSaved} startOpen={notebookOpen} /> : null}
    </div>
  );
}
