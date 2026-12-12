'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { myPaperService } from '@/services/myPaperService';
import { jobService } from '@/services/jobService';
import { MyPaperDetail, PaperQuestion } from '@/types/marking';
import MarkPanel from './MarkPanel';
import QuestionsEditor from './QuestionsEditor';
import StatusChip from './StatusChip';
import { useLoad } from './useLoad';
import { ui } from './ui';

export default function PaperDetailView({ id, step }: { id: string; step?: string | null }) {
  const paper = useLoad<MyPaperDetail>(() => myPaperService.get(id), [id]);
  const questions = useLoad<PaperQuestion[]>(
    async () => (paper.data?.status === 'READY' ? myPaperService.getQuestions(id) : []),
    [id, paper.data?.status]
  );
  const [reading, setReading] = useState(false);
  const [readError, setReadError] = useState<string | null>(null);
  const abort = useRef<AbortController | null>(null);
  const resumed = useRef(false);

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
      if ((e as Error).name !== 'AbortError') setReadError((e as Error).message);
      else return;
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

  // Came back while a read was running: resume polling instead of showing a dead button.
  useEffect(() => {
    const p = paper.data;
    if (p && p.status === 'READING' && p.latestJobId && !resumed.current) {
      resumed.current = true;
      void track(p.latestJobId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paper.data]);
  useEffect(() => () => abort.current?.abort(), []);

  if (paper.loading && !paper.data) return <p className={ui.muted} role="status">Loading your paper...</p>;
  if (paper.error || !paper.data) {
    return (
      <div className={ui.alertError} role="alert">
        {paper.error ?? 'We could not find that paper.'}{' '}
        <Link href="/my-papers" className={ui.btnLink}>Back to my papers</Link>
      </div>
    );
  }
  const p = paper.data;
  const qpFiles = p.files.filter((f) => f.role === 'QUESTION_PAPER');
  const msFiles = p.files.filter((f) => f.role === 'MARK_SCHEME');
  const isReading = reading || p.status === 'READING';

  return (
    <div className="space-y-t-lg">
      <div>
        <Link href="/my-papers" className={ui.btnLink}>&larr; My papers</Link>
        <div className="mt-t-xs flex flex-wrap items-center gap-t-xs">
          <h1 className={ui.h1}>{p.title}</h1>
          <StatusChip status={isReading ? 'READING' : p.status} />
        </div>
        <p className={ui.muted}>{p.board} &middot; {p.subject}</p>
      </div>

      <section className={ui.card} aria-labelledby="files-heading">
        <h2 id="files-heading" className={ui.h2}>Your files</h2>
        <p className={ui.muted}>Question paper: {qpFiles.length} file(s). Mark scheme: {msFiles.length ? `${msFiles.length} file(s)` : 'none (we will write one)'}.</p>
        {p.files.length > 0 && (
          <ul className="mt-t-xs list-disc pl-t-lg text-step--1 text-ink">
            {p.files.map((f) => (
              <li key={f.fileId}>{f.filename ?? f.fileId} <span className="text-ink-soft">({f.role === 'QUESTION_PAPER' ? 'question paper' : 'mark scheme'})</span></li>
            ))}
          </ul>
        )}
      </section>

      {(p.status === 'DRAFT' || p.status === 'FAILED') && !isReading && (
        <section className={ui.card}>
          <h2 className={ui.h2}>Next: read the questions</h2>
          <p className={ui.muted}>We read the questions from your paper so you can check them. This is free.</p>
          <button type="button" className={`${ui.btnPrimary} mt-t-sm`} onClick={start}>Read questions</button>
        </section>
      )}

      {isReading && (
        <div className={ui.alertInfo} role="status" aria-live="polite">Reading your paper. This usually takes under a minute. You can leave this page and come back.</div>
      )}
      {readError && <p className={ui.alertError} role="alert">{readError}</p>}

      {step === 'mark' && p.status === 'READY' && !isReading && (
        <section className={ui.card} aria-labelledby="mark-heading">
          <h2 id="mark-heading" className={ui.h2}>Mark my paper</h2>
          <MarkPanel
            paperId={id}
            hasSchemeFiles={msFiles.length > 0}
            summary="Marking uses 1 paper credit. If marking fails, the credit is returned."
            secondary={<Link href={`/my-papers/${id}/workspace`} className={ui.btnSecondary}>Back to my answers</Link>}
          />
        </section>
      )}

      {p.status === 'READY' && !isReading && (
        <>
          {questions.loading && <p className={ui.muted} role="status">Loading questions...</p>}
          {questions.error && <p className={ui.alertError} role="alert">{questions.error}</p>}
          {questions.data && (
            <QuestionsEditor
              key={questions.data.map((q) => q.id).join(',')}
              initial={questions.data}
              onSave={async (qs) => {
                await myPaperService.saveQuestions(id, qs);
              }}
            />
          )}
          {questions.data && questions.data.length > 0 && (
            <div className={ui.card}>
              <h2 className={ui.h2}>Ready to answer?</h2>
              <p className={ui.muted}>Save any changes first, then start.</p>
              <Link href={`/my-papers/${id}/workspace`} className={`${ui.btnPrimary} mt-t-sm`}>Start answering</Link>
            </div>
          )}
        </>
      )}
    </div>
  );
}
