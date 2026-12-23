"use client";

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import StudentPage from '@/components/v2student/legacy/StudentPage';
import { Busy, PageHead } from '@/components/v2student/legacy/kit';
import { Button, Callout, Card, Chip, Sheet, useToast } from '@/ui/v2';
import { LinkButton as ButtonLink } from '@/components/v2student/legacy/LinkButton';
import { studentSchoolService } from '@/services/studentSchoolService';
import { SchoolQuestionDto, SchoolAttemptDto, StudentAttemptResultDto, SchoolPaperDto } from '@/types/school';
import MathText from '@/components/workspace/MathText';
import { serverDate } from '@/utils/serverTime';

/** An answer not yet on the server: text for written questions, the option id for multiple choice. */
type Unsaved = { text: string; optionId?: number };

const isTimeOver = (e: unknown) => (e as { response?: { status?: number } })?.response?.status === 409;

function AttemptInner() {
  const toast = useToast();
  const params = useParams();
  const paperId = Number(params?.id);

  const [loading, setLoading] = useState(true);
  const [paper, setPaper] = useState<SchoolPaperDto | null>(null);
  const [questions, setQuestions] = useState<SchoolQuestionDto[]>([]);
  const [attempt, setAttempt] = useState<SchoolAttemptDto | null>(null);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [mcqAnswers, setMcqAnswers] = useState<Record<number, number>>({}); // questionId -> selected optionId
  const [result, setResult] = useState<StudentAttemptResultDto | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingQ, setUploadingQ] = useState<number | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [notOpen, setNotOpen] = useState<string | null>(null);
  const [remainingMs, setRemainingMs] = useState<number | null>(null);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'failed'>('idle');
  const deadlineRef = useRef<number | null>(null);
  const submitRef = useRef<(auto?: boolean) => Promise<void>>();
  const unsavedRef = useRef(new Map<number, Unsaved>());
  const queueRef = useRef<Promise<void>>(Promise.resolve());
  const saveTimerRef = useRef<ReturnType<typeof setTimeout>>();
  const submittingRef = useRef(false);
  const attemptId = attempt?.id;

  /** Sends everything unsaved, one request at a time so an older answer can never overwrite a newer one. */
  const flush = useCallback((): Promise<void> => {
    clearTimeout(saveTimerRef.current);
    if (!attemptId) return queueRef.current;
    queueRef.current = queueRef.current.then(async () => {
      const unsaved = unsavedRef.current;
      if (unsaved.size === 0) return;
      setSaveState('saving');
      for (const [questionId, value] of Array.from(unsaved)) {
        try {
          await studentSchoolService.answer(attemptId, questionId, value.text, value.optionId);
          if (unsaved.get(questionId) === value) unsaved.delete(questionId); // unless typed over meanwhile
        } catch (e) {
          if (isTimeOver(e)) {
            unsaved.clear();
            if (!submittingRef.current) void submitRef.current?.(true);
            return;
          }
          setSaveState('failed');
          clearTimeout(saveTimerRef.current);
          saveTimerRef.current = setTimeout(() => void flush(), 10_000);
          return;
        }
      }
      setSaveState('saved');
    });
    return queueRef.current;
  }, [attemptId]);

  const keep = (questionId: number, value: Unsaved, delayMs: number) => {
    unsavedRef.current.set(questionId, value);
    clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => void flush(), delayMs);
  };

  // Save at once when the student switches app or tab; a phone may never come back to this page.
  useEffect(() => {
    const onHide = () => { if (document.visibilityState === 'hidden') void flush(); };
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, [flush]);
  useEffect(() => () => clearTimeout(saveTimerRef.current), []);

  const load = useCallback(async () => {
    if (!paperId) return;
    setLoading(true);
    try {
      const p = await studentSchoolService.paper(paperId);
      setPaper(p);
      // Window gating (the backend also enforces this; this is the UX).
      const now = Date.now();
      if (p.examWindowStart && now < serverDate(p.examWindowStart).getTime()) {
        setNotOpen(`This paper opens at ${serverDate(p.examWindowStart).toLocaleString()}.`);
        return;
      }
      if (p.examWindowEnd && now > serverDate(p.examWindowEnd).getTime()) {
        // The window is closed, but a student who already submitted must still reach their result.
        const done = await studentSchoolService.start(paperId).catch(() => null);
        if (done && done.status && done.status !== 'IN_PROGRESS') {
          setAttempt(done);
          setResult(await studentSchoolService.result(done.id));
          return;
        }
        setNotOpen('The exam window for this paper has closed.');
        return;
      }
      const att = await studentSchoolService.start(paperId);
      setAttempt(att);
      if (att.status && att.status !== 'IN_PROGRESS') {
        setResult(await studentSchoolService.result(att.id));
      } else {
        const [qs, saved] = await Promise.all([
          studentSchoolService.questions(paperId),
          studentSchoolService.savedAnswers(att.id),
        ]);
        const texts: Record<number, string> = {};
        const picks: Record<number, number> = {};
        for (const row of saved) {
          if (row.selectedOptionId != null) picks[row.questionId] = row.selectedOptionId;
          else texts[row.questionId] = row.answerText ?? '';
        }
        setAnswers(texts);
        setMcqAnswers(picks);
        setQuestions(qs);
        deadlineRef.current = att.secondsLeft != null ? Date.now() + att.secondsLeft * 1000 : null;
      }
    } catch {
      /* access errors toasted by apiClient */
    } finally {
      setLoading(false);
    }
  }, [paperId]);

  useEffect(() => {
    load();
  }, [load]);

  const submit = useCallback(async (auto = false) => {
    if (!attempt || submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    try {
      await flush();
      // By choice, never submit with an answer missing. At time up, submit what reached the server.
      if (!auto && unsavedRef.current.size > 0) {
        toast.push({ tone: 'pen', title: 'Some answers are not saved yet', body: 'Check your connection, then submit again.' });
        return;
      }
      const submitted = await studentSchoolService.submit(attempt.id);
      toast.push(auto ? { tone: 'info', title: 'Time is up', body: 'Your answers were submitted.' } : { tone: 'positive', title: 'Submitted' });
      deadlineRef.current = null;
      setAttempt(submitted);
      setResult(await studentSchoolService.result(submitted.id));
    } catch {
      /* toasted; the server submits saved answers by itself once time runs out */
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }, [attempt, flush, toast]);

  // keep a ref so the countdown can trigger auto-submit without re-subscribing
  submitRef.current = submit;

  // Countdown + auto-submit on expiry.
  useEffect(() => {
    if (result || notOpen || deadlineRef.current == null) return;
    let timer: ReturnType<typeof setInterval> | undefined;
    let done = false;
    const tick = () => {
      const left = (deadlineRef.current as number) - Date.now();
      setRemainingMs(left);
      if (left <= 0) {
        done = true;
        clearInterval(timer);
        submitRef.current?.(true);
      }
    };
    tick();
    if (!done) timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [result, notOpen, loading]);

  const uploadImage = async (questionId: number, file: File) => {
    if (!attempt) return false;
    setUploadingQ(questionId);
    try {
      unsavedRef.current.delete(questionId); // the picture replaces what was typed
      await flush();
      const res = await studentSchoolService.answerImage(attempt.id, questionId, file);
      setAnswers((a) => ({ ...a, [questionId]: res.extractedText || '' }));
      toast.push({ tone: 'positive', title: 'Text extracted from your image', body: 'Review it and edit if needed.' });
    } catch {
      /* toasted by apiClient */
    } finally {
      setUploadingQ(null);
    }
    return false;
  };

  /** Asks first; the answers are only sent after the student confirms. */
  const confirmSubmit = () => setConfirming(true);

  // Written answers are AI-marked in the background: refresh the result until it settles.
  const markingPending = result?.aiMarkingStatus === 'PENDING' || result?.aiMarkingStatus === 'RUNNING';
  const resultAttemptId = result?.attemptId;
  useEffect(() => {
    if (!markingPending || !resultAttemptId) return;
    const t = setTimeout(async () => {
      try { setResult(await studentSchoolService.result(resultAttemptId)); } catch { /* toasted */ }
    }, 5000);
    return () => clearTimeout(t);
  }, [markingPending, resultAttemptId, result]);

  if (loading) return <Busy label="Loading the paper" />;

  if (notOpen) {
    return (
      <Callout tone="info" title="Not available">
        <p>{notOpen}</p>
        <ButtonLink href="/student" className="mt-3">Back to my classes</ButtonLink>
      </Callout>
    );
  }

  if (result) {
    const headline = result.released
      ? (result.mark != null
        ? `Your mark: ${result.mark}${result.totalMarks != null ? ` / ${result.totalMarks}` : ''}`
        : (result.reviewPending ? 'Results released: your teacher is reviewing your paper' : 'Results released: your mark is not ready yet'))
      : 'Submitted';
    const sub = result.released
      ? (result.mark != null ? 'Your teacher has released the results.' : (result.reviewPending ? 'Your mark will appear here as soon as your teacher has checked it.' : 'Your written answers are still being marked.'))
      : 'Your answers were submitted. Results will appear once your teacher releases them.';
    return (
      <div className="mx-auto max-w-3xl">
        <Card className="mb-4 flex flex-col items-start gap-2 p-6">
          <h1 className="font-serif text-step-3 font-bold text-ink">{headline}</h1>
          <p className="text-step-0 text-ink-soft">{sub}</p>
          <ButtonLink href="/student" className="mt-2">Back to my classes</ButtonLink>
        </Card>

        {markingPending ? (
          <Callout tone="info" title="Marking your written answers" className="mb-4">This usually takes under a minute. This page updates automatically.</Callout>
        ) : null}
        {result.aiMarkingStatus === 'FAILED' ? (
          <Callout tone="caution" title="Automatic marking of your written answers is delayed" className="mb-4">Your teacher has been given a way to mark them. Your submission is safe.</Callout>
        ) : null}
        {result.released && result.overallFeedback ? (
          <Card className="mb-4">
            <h2 className="mb-2 font-serif text-step-2 font-bold text-ink">Overall feedback</h2>
            <p className="whitespace-pre-wrap text-step-0 text-ink-soft [overflow-wrap:anywhere]">{result.overallFeedback}</p>
          </Card>
        ) : null}

        {result.released && result.answers && result.answers.length > 0 ? (
          <section aria-labelledby="qb-h" className="mt-6">
            <h2 id="qb-h" className="mb-3 font-serif text-step-3 font-bold text-ink">Question breakdown</h2>
            <ul className="flex flex-col gap-4">
              {result.answers.map((a, i) => {
                const gotItRight = a.maxMarks != null && a.marksAwarded === a.maxMarks;
                return (
                  <li key={a.questionId}>
                    <Card className="flex flex-col gap-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-serif text-step-1 font-bold text-ink">Question {i + 1}</h3>
                        <Chip tone={gotItRight ? 'positive' : a.marksAwarded ? 'caution' : 'pen'}>
                          {a.marksAwarded ?? 0}{a.maxMarks != null ? ` / ${a.maxMarks}` : ''} marks
                        </Chip>
                      </div>
                      {a.questionText ? <p className="text-step-0 text-ink [overflow-wrap:anywhere]"><MathText text={a.questionText} /></p> : null}

                      {a.type === 'MCQ' ? (
                        <ul className="flex flex-col gap-2">
                          {(a.options || []).map((o) => (
                            <li key={o.id} className="flex flex-wrap items-center gap-2">
                              <Chip tone={o.correct ? 'positive' : o.selected ? 'pen' : 'neutral'} icon={o.correct ? 'tick' : o.selected ? 'cross' : false}>
                                {o.keyLabel ? `${o.keyLabel}. ` : ''}{o.text}
                              </Chip>
                              {o.selected ? <span className="text-step--1 text-ink-soft">your answer</span> : null}
                              {o.correct && !o.selected ? <span className="text-step--1 text-ink-soft">correct answer</span> : null}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <>
                          <p className="text-step-0 text-ink [overflow-wrap:anywhere]"><strong>Your answer:</strong> {a.answerText || <em>(no answer)</em>}</p>
                          {a.imageUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={a.imageUrl} alt="Your answer" className="max-h-52 max-w-full rounded-t-sm border border-line" />
                          ) : null}
                          {a.aiFeedback ? <p className="text-step-0 text-ink-soft [overflow-wrap:anywhere]"><strong>Feedback:</strong> {a.aiFeedback}</p> : null}
                          {a.correctAnswerText ? <p className="text-step-0 text-ink-soft [overflow-wrap:anywhere]"><strong>Model answer:</strong> {a.correctAnswerText}</p> : null}
                          {a.modelAnswerImageUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={a.modelAnswerImageUrl} alt="Model answer" className="max-h-52 max-w-full rounded-t-sm border border-line" />
                          ) : null}
                        </>
                      )}
                    </Card>
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}
      </div>
    );
  }

  const mins = remainingMs != null ? Math.max(0, Math.floor(remainingMs / 60000)) : null;
  const secs = remainingMs != null ? Math.max(0, Math.floor((remainingMs % 60000) / 1000)) : null;
  const lowTime = remainingMs != null && remainingMs < 60_000;

  return (
    <div className="mx-auto max-w-3xl">
      <PageHead
        title={paper?.name ?? 'Attempt paper'}
        lead="Answer each question, then submit."
        actions={
          remainingMs != null ? (
            <p className={`rounded-t-md border px-4 py-2 text-right ${lowTime ? 'border-pen bg-pen-soft text-pen' : 'border-line bg-surface-raised text-ink'}`} role="timer" aria-label={`Time left ${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`}>
              <span className="block text-step--1 font-semibold">Time left</span>
              <span className="block font-serif text-step-3 font-bold tabular-nums">{`${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`}</span>
            </p>
          ) : null
        }
      />
      {remainingMs != null ? (
        <Callout tone={lowTime ? 'pen' : 'info'} title={lowTime ? 'Less than a minute left' : 'Auto-submit'} className="mb-4">
          {lowTime ? 'Your work will auto-submit when time runs out.' : 'Answers auto-submit when the timer reaches zero.'}
        </Callout>
      ) : null}

      <ol className="flex list-none flex-col gap-6 p-0" aria-label="Questions">
        {questions.map((q, i) => (
          <li key={q.id}>
            <Card className="flex flex-col gap-3 p-4 sm:p-6">
              <h2 className="flex flex-wrap items-center gap-2 font-serif text-step-1 font-bold text-ink">
                Question {i + 1} {q.marks ? <Chip tone="neutral" icon={false}>{q.marks} {q.marks === 1 ? 'mark' : 'marks'}</Chip> : null}
              </h2>
              {q.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={q.imageUrl} alt={`Question ${i + 1}`} className="max-h-80 max-w-full rounded-t-sm border border-line" />
              ) : null}
              {q.text ? <p className="text-step-0 text-ink [overflow-wrap:anywhere]">{q.text}</p> : null}
              {q.type === 'MCQ' ? (
                <fieldset className="flex flex-col gap-2">
                  <legend className="v2-sr-only">Options for question {i + 1}</legend>
                  {(q.options || []).map((opt) => (
                    <label key={opt.id} className={`flex min-h-[44px] cursor-pointer items-center gap-3 rounded-t-lg border-2 p-3 focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-2 focus-within:outline-focus ${mcqAnswers[q.id] === opt.id ? 'border-accent bg-accent-soft text-accent-strong' : 'border-line bg-surface-raised text-ink'}`}>
                      <input type="radio" name={`q-${q.id}`} className="v2-sr-only" checked={mcqAnswers[q.id] === opt.id} onChange={() => { setMcqAnswers((m) => ({ ...m, [q.id]: opt.id })); keep(q.id, { text: '', optionId: opt.id }, 0); }} />
                      <span aria-hidden="true" className={`grid h-6 w-6 shrink-0 place-items-center rounded-t-pill border-2 ${mcqAnswers[q.id] === opt.id ? 'border-accent bg-accent' : 'border-line-strong bg-surface-raised'}`}>
                        {mcqAnswers[q.id] === opt.id ? <span className="h-2.5 w-2.5 rounded-t-pill bg-accent-on" /> : null}
                      </span>
                      <span className="text-step-0 [overflow-wrap:anywhere]">{opt.keyLabel ? `${opt.keyLabel}. ` : ''}{opt.text}</span>
                    </label>
                  ))}
                </fieldset>
              ) : (
                <>
                  <div className="flex flex-wrap items-center gap-3">
                    <label className={`v2-state inline-flex min-h-[44px] cursor-pointer items-center rounded-t-md border border-line-strong bg-surface-raised px-4 font-semibold text-ink focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-2 focus-within:outline-focus hover:bg-surface-sunken ${uploadingQ === q.id ? 'opacity-50' : ''}`}>
                      {uploadingQ === q.id ? 'Reading your handwriting' : 'Upload handwritten answer'}
                      <input
                        type="file"
                        accept="image/*"
                        className="v2-sr-only"
                        disabled={uploadingQ === q.id}
                        aria-label={`Upload a handwritten answer for question ${i + 1}`}
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          e.target.value = '';
                          if (f) uploadImage(q.id, f);
                        }}
                      />
                    </label>
                    <span className="text-step--1 text-ink-soft">We will read your handwriting. Edit the text if needed.</span>
                  </div>
                  <textarea
                    rows={5}
                    aria-label={`Your answer to question ${i + 1}`}
                    placeholder="Type your answer, or upload a photo above..."
                    value={answers[q.id] || ''}
                    onChange={(e) => { const text = e.target.value; setAnswers((a) => ({ ...a, [q.id]: text })); keep(q.id, { text }, 1500); }}
                    onBlur={() => void flush()}
                    className="v2-focus min-h-[120px] w-full resize-y rounded-t-md border border-line-strong bg-surface-sunken p-3 text-[16px] text-ink placeholder:text-ink-faint"
                  />
                </>
              )}
            </Card>
          </li>
        ))}
      </ol>
      {questions.length === 0 ? <Card>No questions in this paper.</Card> : null}
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Button size="lg" loading={submitting} loadingLabel="Submitting" disabled={questions.length === 0} onClick={confirmSubmit}>Submit answers</Button>
        <p role="status" className={`text-step--1 ${saveState === 'failed' ? 'font-semibold text-pen' : 'text-ink-soft'}`}>
          {saveState === 'saving' ? 'Saving' : saveState === 'saved' ? 'All answers saved' : saveState === 'failed' ? 'Not saved yet. Check your connection; we will keep trying.' : ''}
        </p>
      </div>

      <Sheet open={confirming} onClose={() => setConfirming(false)} title="Submit your answers?">
        <div className="flex flex-col gap-4">
          <p className="text-step-0 text-ink-soft">You will not be able to change them after submitting.</p>
          <div className="flex flex-wrap gap-3">
            <Button variant="secondary" onClick={() => setConfirming(false)}>Keep working</Button>
            <Button onClick={() => { setConfirming(false); void submit(false); }}>Submit</Button>
          </div>
        </div>
      </Sheet>
    </div>
  );
}

export default function StudentAttemptPage() {
  return (
    <StudentPage roles={['SCHOOL_STUDENT']}>
      <AttemptInner />
    </StudentPage>
  );
}
