'use client';

import { Chip, Circle, MarginNote, MarkCode, MarkGlyph, Button } from '@/ui/v2';
import type { QuestionResult, Workspace } from '@/types/marking';
import MathText from '@/components/workspace/MathText';
import { resolveFileUrl } from '@/components/workspace/PaperViewer';
import { formatMarks } from '../helpers';
import AnnotatedWork, { MarginMark } from './AnnotatedWork';
import { firstSentence, needsReview, placedMarks, questionStatus, resolveLines } from './resultModel';

export interface QuestionWork {
  questionText?: string;
  typed?: string;
  photoUrl?: string;
  /** every page of the answer in order (photos, or the pen page picture): what the reader's boxes refer to */
  images?: string[];
  stylus?: boolean;
}

/** What the student wrote, per questionId, from the workspace payload. Everything is optional: the result stands without it. */
export function workByQuestion(ws: Workspace | null): Record<string, QuestionWork> {
  const out: Record<string, QuestionWork> = {};
  if (!ws) return out;
  for (const q of ws.questions ?? []) if (q.id) out[String(q.id)] = { ...out[String(q.id)], questionText: q.text };
  for (const a of ws.answers ?? []) {
    const key = String(a.questionId);
    const w: QuestionWork = { ...out[key] };
    if (a.mode === 'TYPED' && a.text?.trim()) w.typed = a.text;
    if ((a.mode === 'PHOTO' || a.mode === 'STYLUS') && a.fileIds?.length) {
      const urls = a.fileIds.map((id) => ws.fileUrls?.[id]).filter((u): u is string => !!u).map(resolveFileUrl);
      if (urls.length === a.fileIds.length) w.images = urls; // all or nothing: box image numbers count every page
      if (a.mode === 'PHOTO' && urls[0]) w.photoUrl = urls[0];
    }
    if (a.mode === 'STYLUS' && a.strokesJson) w.stylus = true;
    out[key] = w;
  }
  return out;
}

/**
 * The hero: the student's paper with the examiner's pen layer on it. One row per question: the marks (circled when some
 * were lost), the student's working when we have it, a tick or cross with its code for every scheme line, and one margin
 * note. Every mark is a 44px button that opens the explanation.
 */
export default function MarkedScript({
  questions,
  work,
  selected,
  onSelect,
  draw,
  saved,
  onNotebook,
}: {
  questions: QuestionResult[];
  work: Record<string, QuestionWork>;
  selected: string | null;
  onSelect: (id: string) => void;
  draw: boolean;
  /** questions already added to the notebook in this visit */
  saved?: Set<string>;
  /** opens the question's panel with the notebook form ready */
  onNotebook?: (id: string) => void;
}) {
  return (
    <section aria-labelledby="v2-script-h" data-testid="marked-script">
      <h2 id="v2-script-h" className="mb-2 font-serif text-step-2 font-semibold">
        Your marked script
      </h2>
      <ol className="v2s-sheet m-0 list-none p-0">
        {questions.map((q) => {
          const st = questionStatus(q);
          const skipped = st === 'not-submitted';
          const { lines } = resolveLines(q);
          const w = work[q.questionId];
          const placed = skipped ? [] : placedMarks(q);
          const onWork = w?.images?.length ? placed.filter((m) => m.box) : [];
          const typedLines = w?.typed ? w.typed.split(/\r?\n/).filter((l) => l.trim()) : [];
          const note = !skipped && (st !== 'full' || needsReview(q)) ? firstSentence(q.feedback) : '';
          return (
            <li key={q.questionId} className="v2s-row" data-selected={selected === q.questionId} data-testid="script-row">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 sm:block">
                <p className="font-serif text-step-1 font-bold">Question {q.label}</p>
                {skipped ? null : (
                  <p className="text-step-1 font-semibold tabular-nums sm:mt-2" role="img" aria-label={`${q.awarded} out of ${q.max} marks`}>
                    {st === 'full' ? (
                      formatMarks(q.awarded, q.max)
                    ) : (
                      <Circle label="marks lost" seed={q.questionId} draw={draw}>
                        {formatMarks(q.awarded, q.max)}
                      </Circle>
                    )}
                  </p>
                )}
              </div>
              <div className="flex min-w-0 flex-col gap-2">
                {w?.questionText ? (
                  <p className="max-w-prose text-step--1 text-ink-soft">
                    <MathText text={w.questionText} />
                  </p>
                ) : null}
                {w?.typed && placed.some((m) => m.line >= 1) ? (
                  <ol className="v2s-work m-0 list-none p-0 text-step-0" data-testid="typed-marked">
                    {typedLines.map((line, i) => (
                      <li key={i} className="flex flex-wrap items-center gap-x-2">
                        <span className="min-w-0 flex-1"><MathText text={line} /></span>
                        {placed.filter((m) => m.line === i + 1).map((m) => (
                          <MarginMark key={m.reason} m={m} label={`${m.code ?? 'Mark'} ${m.state === 'awarded' ? 'earned' : 'lost'}`} seed={`${q.questionId}-t${m.reason}`} draw={draw} pressed={selected === q.questionId} onSelect={() => onSelect(q.questionId)} />
                        ))}
                      </li>
                    ))}
                  </ol>
                ) : w?.typed ? <p className="v2s-work text-step-0"><MathText text={w.typed} /></p> : null}
                {onWork.length > 0 ? (
                  <AnnotatedWork images={w!.images!} marks={onWork} label={q.label} selected={selected === q.questionId} draw={draw} onSelect={() => onSelect(q.questionId)} />
                ) : w?.photoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={w.photoUrl} alt={`Your handwritten answer to question ${q.label}`} className="max-h-64 w-auto max-w-full rounded-t-sm border border-line" />
                ) : null}
                {w?.stylus ? <p className="text-step--1 text-ink-soft">You wrote this answer with the pen.</p> : null}

                <div className="flex flex-wrap items-center gap-1">
                  {skipped ? (
                    <Chip tone="neutral" icon="info">
                      Not submitted: left out of your total
                    </Chip>
                  ) : lines.length > 0 ? (
                    lines.map((l, i) => (
                      <MarkCode
                        key={`${l.code}-${i}`}
                        code={l.code as string}
                        state={l.state}
                        reason={l.text}
                        seed={`${q.questionId}-${i}`}
                        draw={draw}
                        pressed={selected === q.questionId}
                        onActivate={() => onSelect(q.questionId)}
                      />
                    ))
                  ) : (
                    <>
                      <MarkGlyph kind={st === 'full' ? 'tick' : 'cross'} seed={q.questionId} size={26} draw={draw} label={st === 'full' ? `Full marks, ${q.awarded} out of ${q.max}` : `Marks lost, ${q.awarded} out of ${q.max}`} />
                    </>
                  )}
                  {needsReview(q) && !skipped ? <MarkGlyph kind="wave" seed={`${q.questionId}-r`} size={26} label="Needs a second look" /> : null}
                  <Button variant="quiet" onClick={() => onSelect(q.questionId)} aria-pressed={selected === q.questionId} aria-label={`Why question ${q.label} got these marks`}>
                    Why?
                  </Button>
                  {!skipped && st !== 'full' && onNotebook ? (
                    saved?.has(q.questionId) ? (
                      <span className="inline-flex min-h-[44px] items-center px-2 text-step--1 font-semibold text-positive" data-testid="row-notebook-saved">In your notebook</span>
                    ) : (
                      <Button variant="quiet" onClick={() => onNotebook(q.questionId)} aria-label={`Add question ${q.label} to your notebook`} data-testid="row-add-to-notebook">
                        Add to notebook
                      </Button>
                    )
                  ) : null}
                </div>
                {note ? <MarginNote seed={q.questionId}>{note}</MarginNote> : null}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
