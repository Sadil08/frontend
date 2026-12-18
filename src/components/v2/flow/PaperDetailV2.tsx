'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import QuestionsEditor from '@/components/mypapers/QuestionsEditor';
import { useLoad } from '@/components/mypapers/useLoad';
import { jobService } from '@/services/jobService';
import { myPaperService } from '@/services/myPaperService';
import type { MyPaperDetail, PaperQuestion } from '@/types/marking';
import { Button, ButtonLink } from '@/ui/v2/Button';
import { Callout } from '@/ui/v2/Callout';
import { Card } from '@/ui/v2/Card';
import StudentShell from '../StudentShell';
import AnswerScriptCard from './AnswerScriptCard';
import MarkPanelV2 from './MarkPanelV2';
import Stepper, { type StepItem, type StepState } from './Stepper';
import StatusChipV2, { nextAction } from './status';

/** The paper's journey as five steps. Derived from the paper status and its latest job, so it is right after a reload. */
export function journeySteps(p: Pick<MyPaperDetail, 'status' | 'latestJobState'>, reading: boolean): StepItem[] {
  const s = reading ? 'READING' : p.status;
  const order = ['Uploaded', 'Reading the questions', 'Check the questions', 'Answer', 'Marking'];
  // index of the step that is current; steps before it are done
  const at = s === 'DRAFT' ? 1 : s === 'READING' ? 1 : s === 'FAILED' ? 1 : s === 'READY' ? 2 : s === 'MARKING' ? 4 : 5;
  const hints = ['Your files are safe and private.', 'We read the questions from your paper. This is free.', 'Fix anything we got wrong before you start.', 'Write, photograph or type your answers.', 'You check what we read, then it is marked.'];
  return order.map((label, i) => {
    let state: StepState = i < at ? 'done' : i === at ? 'current' : 'upcoming';
    if (i === at && s === 'DRAFT') state = 'waiting';
    if (i === at && s === 'FAILED') state = 'failed';
    if (i === 4 && s === 'MARKING' && p.latestJobState === 'AWAITING_REVIEW') state = 'waiting';
    return { key: `s${i}`, label, hint: hints[i], state };
  });
}

export default function PaperDetailV2({ id, step }: { id: string; step?: string | null }) {
  return (
    <StudentShell>
      <Body id={id} step={step} />
    </StudentShell>
  );
}

function Body({ id, step }: { id: string; step?: string | null }) {
  const paper = useLoad<MyPaperDetail>(() => myPaperService.get(id), [id]);
  const questions = useLoad<PaperQuestion[]>(async () => (paper.data?.status === 'READY' ? myPaperService.getQuestions(id) : []), [id, paper.data?.status]);
  const [reading, setReading] = useState(false);
  const [readError, setReadError] = useState<string | null>(null);
  const abort = useRef<AbortController | null>(null);
  const resumed = useRef(false);
  const [dirty, setDirty] = useState(false);

  const track = async (jobId: string) => {
    abort.current?.abort();
    const ac = new AbortController();
    abort.current = ac;
    setReading(true);
    setReadError(null);
    try {
      const job = await jobService.poll(jobId, { signal: ac.signal });
      if (job.state === 'FAILED') setReadError('We could not read the questions from this paper. Try again, or check your files.');
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
      setReadError((e as Error).message);
    }
    setReading(false);
    paper.reload();
  };

  const start = async () => {
    setReadError(null);
    setReading(true);
    try {
      const { jobId } = await myPaperService.readQuestions(id);
      await track(jobId);
    } catch (e) {
      setReadError((e as Error).message);
      setReading(false);
    }
  };

  // Came back while a read was running (left the page, refreshed, opened from My uploads): resume polling, never a dead button.
  useEffect(() => {
    const p = paper.data;
    if (p && p.status === 'READING' && p.latestJobId && !resumed.current) {
      resumed.current = true;
      void track(p.latestJobId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paper.data]);
  useEffect(() => () => abort.current?.abort(), []);

  if (paper.loading && !paper.data) return <p role="status" className="text-step-0 text-ink-soft">Loading your paper&hellip;</p>;
  if (paper.error || !paper.data) {
    return (
      <Callout tone="pen" title="We could not open that paper">
        {paper.error ?? 'We could not find that paper.'}{' '}
        <Link href="/my-papers" className="v2-focus inline-flex min-h-[44px] items-center rounded-t-md font-semibold underline">Back to my uploads</Link>
      </Callout>
    );
  }
  const p = paper.data;
  const qpFiles = p.files.filter((f) => f.role === 'QUESTION_PAPER');
  const msFiles = p.files.filter((f) => f.role === 'MARK_SCHEME');
  const isReading = reading || p.status === 'READING';
  const act = nextAction(p);
  const marking = (p.status === 'MARKING' || p.status === 'MARKED') && !!p.latestJobId;

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <div>
        <Link href="/my-papers" className="v2-focus inline-flex min-h-[44px] items-center rounded-t-md font-semibold text-accent underline underline-offset-2">&larr; My uploads</Link>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <h1 className="min-w-0 break-words font-serif text-step-4 font-bold text-ink">{p.title}</h1>
          <StatusChipV2 status={isReading ? 'READING' : p.status === 'MARKING' && p.latestJobState === 'AWAITING_REVIEW' ? 'AWAITING_REVIEW' : p.status} />
        </div>
        <p className="text-step--1 text-ink-soft">{p.board} &middot; {p.subject}</p>
      </div>

      {p.bundlePaper ? null : <Card role="group" aria-labelledby="journey-h">
        <h2 id="journey-h" className="mb-3 font-serif text-step-1 font-semibold text-ink">Where this paper is</h2>
        <Stepper label="Paper steps" steps={journeySteps(p, isReading)} />
        {isReading ? (
          <p role="status" aria-live="polite" className="mt-3 text-step-0 text-ink">Reading your paper. This usually takes under a minute. You can leave this page and come back; it is also listed under My uploads.</p>
        ) : null}
      </Card>}

      {marking ? (
        <Card className="flex flex-col items-start gap-2" role="group" aria-labelledby="marking-h">
          <h2 id="marking-h" className="font-serif text-step-1 font-semibold text-ink">{p.status === 'MARKED' ? 'Your marked paper' : 'Marking'}</h2>
          <p className="text-step-0 text-ink-soft">
            {p.latestJobState === 'AWAITING_REVIEW'
              ? 'We are waiting for you to check what we read. Marking carries on once you do.'
              : p.status === 'MARKED'
                ? 'Your paper has been marked.'
                : 'Your paper is being marked. You can leave and come back.'}
          </p>
          <ButtonLink href={act.href}>{act.label}</ButtonLink>
        </Card>
      ) : null}

      {(p.status === 'DRAFT' || p.status === 'FAILED') && !isReading ? (
        <Card className="flex flex-col items-start gap-2" role="group" aria-labelledby="read-h">
          <h2 id="read-h" className="font-serif text-step-1 font-semibold text-ink">Next: read the questions</h2>
          <p className="text-step-0 text-ink-soft">We read the questions from your paper so you can check them. This is free.</p>
          <Button size="lg" onClick={() => void start()}>Read questions</Button>
        </Card>
      ) : null}
      {readError ? <Callout tone="pen" title="Reading did not finish">{readError}</Callout> : null}

      {p.bundlePaper ? null : <Card role="group" aria-labelledby="files-h">
        <h2 id="files-h" className="font-serif text-step-1 font-semibold text-ink">Your files</h2>
        <p className="text-step--1 text-ink-soft">Question paper: {qpFiles.length} file(s). Mark scheme: {msFiles.length ? `${msFiles.length} file(s)` : 'none (we will write one)'}.</p>
        {p.files.length > 0 ? (
          <ul className="mt-2 list-disc pl-5 text-step--1 text-ink">
            {p.files.map((f) => (
              <li key={f.fileId}>{f.filename ?? f.fileId} <span className="text-ink-soft">({f.role === 'QUESTION_PAPER' ? 'question paper' : 'mark scheme'})</span></li>
            ))}
          </ul>
        ) : null}
      </Card>}

      {step === 'mark' && p.status === 'READY' && !isReading ? (
        <Card role="group" aria-labelledby="mark-h">
          <h2 id="mark-h" className="mb-3 font-serif text-step-2 font-semibold text-ink">Mark my paper</h2>
          <MarkPanelV2
            paperId={id}
            hasSchemeFiles={msFiles.length > 0}
            bundlePaper={p.bundlePaper}
            secondary={<ButtonLink href={`/my-papers/${id}/workspace`} variant="secondary" size="lg">Back to my answers</ButtonLink>}
          />
        </Card>
      ) : null}

      {p.status === 'READY' && !isReading ? (
        <>
          {questions.loading ? <p role="status" className="text-step-0 text-ink-soft">Loading questions&hellip;</p> : null}
          {questions.error ? <Callout tone="pen" title="We could not load the questions">{questions.error}</Callout> : null}
          {questions.data && !p.bundlePaper ? (
            <div className="fl-touch">
              <QuestionsEditor key={questions.data.map((q) => q.id).join(',')} initial={questions.data} onDirtyChange={setDirty} onSave={(qs) => myPaperService.saveQuestions(id, qs)} />
            </div>
          ) : null}
          {questions.data && questions.data.length > 0 && !dirty ? <AnswerScriptCard paperId={id} /> : null}
          {questions.data && questions.data.length > 0 ? (
            <Card className="flex flex-col items-start gap-2" role="group" aria-labelledby="go-h">
              <h2 id="go-h" className="font-serif text-step-1 font-semibold text-ink">Ready to answer?</h2>
              <p className="text-step-0 text-ink-soft">{dirty ? 'You have question changes that are not saved. Save them first, or they will be lost.' : 'Save any changes first, then start.'}</p>
              {dirty ? (
                <Button size="lg" disabled>Start answering</Button>
              ) : (
                <ButtonLink href={`/my-papers/${id}/workspace`} size="lg">Start answering</ButtonLink>
              )}
            </Card>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
