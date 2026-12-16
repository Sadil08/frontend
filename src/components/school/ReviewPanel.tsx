'use client';

import { useState, type FormEvent } from 'react';
import { Button, Card, Chip, Input } from '@/ui/v2';
import { ActionError, ErrorBox, Loading, TextAreaField, useLoad } from '@/ui/admin/kit';
import { attemptReviewService } from '@/services/schoolPaperService';
import type { SchoolAttemptReviewDto } from '@/types/school';

/** One submission: every answer with the AI's marks and feedback, and the teacher's override (a note is required). */
export default function ReviewPanel({ attempt, totalMarks, busy, error, onOverride }: { attempt: SchoolAttemptReviewDto; totalMarks: number; busy: boolean; error?: string; onOverride: (mark: number, note: string) => void }) {
  const answers = useLoad(() => attemptReviewService.answers(attempt.id), `answers-${attempt.id}`);
  const history = useLoad(() => attemptReviewService.history(attempt.id), `history-${attempt.id}`);
  const [mark, setMark] = useState(String(attempt.effectiveMark ?? attempt.aiMark ?? 0));
  const [note, setNote] = useState('');
  const [problems, setProblems] = useState<{ mark?: string; note?: string }>({});
  const max = totalMarks;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const n = Number(mark);
    const v = {
      mark: mark.trim() === '' || !Number.isInteger(n) || n < 0 || n > max ? `Enter a whole mark from 0 to ${max}` : undefined,
      note: note.trim() ? undefined : 'A note is required',
    };
    setProblems(v);
    if (!v.mark && !v.note) onOverride(n, note.trim());
  };

  return (
    <div className="flex flex-col gap-3">
      {answers.error && !answers.data ? <ErrorBox error={answers.error} what="the answers" onRetry={answers.reload} /> : null}
      {answers.loading && !answers.data ? <Loading what="the answers" /> : null}
      {answers.data?.length === 0 ? <p>No answers recorded.</p> : null}
      {answers.data?.map((a, i) => (
        <Card key={a.questionId} className="flex min-w-0 flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-serif text-step-1 font-semibold">Q{i + 1}</h3>
            {a.maxMarks != null ? <Chip tone="neutral">{a.maxMarks} marks</Chip> : null}
            {a.aiMark != null ? <Chip tone="accent">AI: {a.aiMark}</Chip> : null}
          </div>
          <p>
            <strong>Question:</strong> {a.questionText || '—'}
          </p>
          {a.imageUrl ? (
            <a href={a.imageUrl} target="_blank" rel="noreferrer" className="v2-focus self-start">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={a.imageUrl} alt="Student handwritten answer" className="max-h-60 max-w-full rounded-t-sm border border-line" />
            </a>
          ) : null}
          <p className="whitespace-pre-wrap">
            <strong>{a.imageUrl ? 'Extracted answer:' : 'Answer:'}</strong> {a.answerText || <em>(no answer)</em>}
          </p>
          {a.aiFeedback ? (
            <p className="text-ink-soft">
              <strong>AI feedback:</strong> {a.aiFeedback}
            </p>
          ) : null}
          {a.markingScheme ? (
            <p className="text-ink-soft">
              <strong>Marking scheme:</strong> {a.markingScheme}
            </p>
          ) : null}
        </Card>
      ))}
      {history.data?.length ? (
        <section aria-label="Mark history" className="flex min-w-0 flex-col gap-2 border-t border-line pt-3">
          <h3 className="font-serif text-step-1 font-semibold">Mark history</h3>
          <ul className="flex flex-col gap-2">
            {history.data.map((c) => (
              <li key={c.changedAt} className="flex flex-wrap items-baseline gap-x-2 break-words">
                <strong>{`${c.oldMark ?? '—'} → ${c.newMark}`}</strong>
                <span className="text-ink-soft">
                  {c.changedBy}, {new Date(c.changedAt).toLocaleString()}: {c.note}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <form onSubmit={submit} noValidate className="flex flex-col gap-3 border-t border-line pt-3" aria-label="Override total mark">
        <h3 className="font-serif text-step-1 font-semibold">Override total mark</h3>
        <Input label={`Mark (out of ${totalMarks || '?'})`} type="number" min={0} max={max} value={mark} error={problems.mark} onChange={(e) => setMark(e.target.value)} />
        <TextAreaField label="Why (required, kept in the audit trail)" rows={3} value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)} />
        <ActionError>{problems.note ?? error}</ActionError>
        <div className="adm-actions">
          <Button type="submit" loading={busy} loadingLabel="Saving">
            Save override
          </Button>
        </div>
      </form>
    </div>
  );
}
