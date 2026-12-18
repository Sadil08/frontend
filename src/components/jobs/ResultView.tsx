'use client';

import Link from 'next/link';
import { useState } from 'react';
import { jobService } from '@/services/jobService';
import { JobResult, QuestionResult } from '@/types/marking';
import MathText from '@/components/workspace/MathText';
import { useLoad } from '@/components/mypapers/useLoad';
import { ui } from '@/components/mypapers/ui';
import CoachDiagramView from './CoachDiagram';
import SaveToNotebook from './SaveToNotebook';
import { flagLabel, formatMarks, isNotSubmitted, marksLost, schemeSourceLabel, scoreSummary } from './helpers';

export default function ResultView({ jobId }: { jobId: string }) {
  const { data, loading, error, reload } = useLoad<JobResult>(() => jobService.getResult(jobId), [jobId]);
  if (loading && !data) return <p className={ui.muted} role="status">Loading your result...</p>;
  if (error || !data) {
    return (
      <div role="alert" className={ui.alertError}>
        {error ?? 'We could not load your result.'} <button type="button" className={ui.btnLink} onClick={reload}>Try again</button>
      </div>
    );
  }
  return <Result jobId={jobId} r={data} />;
}

function Result({ jobId, r }: { jobId: string; r: JobResult }) {
  const s = scoreSummary(r);
  const ai = r.schemeSource === 'AI';
  const labelOf = (qid: string) => r.perQuestion.find((q) => q.questionId === qid)?.label ?? '?';
  return (
    <div className="space-y-t-lg">
      <section className={ui.card} aria-labelledby="score-h">
        <h1 id="score-h" className={ui.h1}>Your result</h1>
        <p className="mt-t-sm flex flex-wrap items-baseline gap-t-sm">
          <span className="text-step-4 font-semibold text-ink" data-testid="score-marks" role="img" aria-label={r.totalAvailable ? `${r.totalAwarded} out of ${r.totalAvailable} marks` : s.marks}>{s.marks}</span>
          {s.percent && <span className="text-step-3 text-ink-soft" data-testid="score-percent">{s.percent}</span>}
        </p>
        <p className={`${ui.muted} mt-t-2xs`} data-testid="percent-note">{s.note}</p>
        <p className="mt-t-sm">
          <span
            data-testid="scheme-source"
            className={`inline-flex items-center rounded-t-pill border px-t-xs py-t-2xs text-step--1 font-medium ${ai ? 'border-caution bg-caution-soft text-ink' : 'border-positive bg-positive-soft text-positive'}`}
          >
            {ai ? '⚠ ' : '✓ '}{schemeSourceLabel(r.schemeSource)}
          </span>
        </p>
        {ai && <p className={`${ui.alertWarn} mt-t-xs`}>This paper was marked with a scheme written by AI, not the official one. Marks may differ from the real exam board&apos;s.</p>}
      </section>

      <section aria-labelledby="q-h" className="space-y-t-xs">
        <h2 id="q-h" className={ui.h2}>Question by question</h2>
        {r.perQuestion.map((q) => (
          <QuestionRow key={q.questionId} q={q} jobId={jobId} />
        ))}
      </section>

      <section className={ui.card} aria-labelledby="coach-h">
        <h2 id="coach-h" className={ui.h2}>What to do next</h2>
        {r.coach.summary && <p className="mt-t-xs text-ink"><MathText text={r.coach.summary} /></p>}
        {r.coach.practiceTopics.length > 0 && (
          <>
            <h3 className="mt-t-sm font-medium text-ink">Practise next</h3>
            <ul className="mt-t-2xs list-disc pl-t-lg text-ink">
              {r.coach.practiceTopics.map((t) => (
                <li key={t.topic}><strong>{t.topic}</strong>{t.reason ? `: ${t.reason}` : ''}</li>
              ))}
            </ul>
          </>
        )}
        {r.coach.diagrams.length > 0 && (
          <div className="mt-t-sm space-y-t-xs">
            {r.coach.diagrams.map((d, i) => (
              <CoachDiagramView key={`${d.questionId}-${i}`} diagram={d} label={labelOf(d.questionId)} />
            ))}
          </div>
        )}
        <p className="mt-t-md flex flex-wrap items-center gap-t-sm">
          <button type="button" className={ui.btnSecondary} disabled aria-disabled="true">Video of weak questions (coming soon)</button>
          <Link href="/notebook" className={ui.btnLink}>Open my notebook</Link>
        </p>
      </section>
      <p className={ui.muted}>AI marking can be wrong. If a mark looks off, check the scheme lines above.</p>
    </div>
  );
}

function QuestionRow({ q, jobId }: { q: QuestionResult; jobId: string }) {
  const [open, setOpen] = useState(false);
  const skipped = isNotSubmitted(q);
  const lost = skipped ? 0 : marksLost(q);
  return (
    <div className="rounded-t-lg border border-line bg-surface-raised" data-testid="question-row">
      <h3>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={`q-${q.questionId}`}
          onClick={() => setOpen((o) => !o)}
          className="flex min-h-[2.75rem] w-full flex-wrap items-center gap-t-sm px-t-md py-t-xs text-left text-step-0 text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus"
        >
          <span className="font-semibold">Question {q.label}</span>
          <span className="font-mono" role="img" aria-label={`${q.awarded} out of ${q.max} marks`}>{formatMarks(q.awarded, q.max)}</span>
          {skipped ? null : lost > 0 ? <span className="text-step--1 text-negative">{'−'}{lost} lost</span> : <span className="text-step--1 text-positive">{'✓'} full marks</span>}
          {q.flags.map((f) => (
            <span key={f} className="rounded-t-pill border border-caution bg-caution-soft px-t-xs text-step--1 text-ink" data-testid="flag">{'⚠'} {flagLabel(f)}</span>
          ))}
          <span aria-hidden="true" className="ml-auto text-ink-soft">{open ? '▲' : '▼'}</span>
        </button>
      </h3>
      {open && (
        <div id={`q-${q.questionId}`} className="space-y-t-sm border-t border-line px-t-md py-t-sm">
          {q.reasons.length > 0 && (
            <div>
              <p className="font-medium text-ink">Why</p>
              <ul className="list-disc pl-t-lg text-ink">{q.reasons.map((x, i) => <li key={i}><MathText text={x} /></li>)}</ul>
            </div>
          )}
          {q.schemeLines.length > 0 && (
            <div>
              <p className="font-medium text-ink">Mark scheme</p>
              <ul className="list-disc pl-t-lg font-mono text-ink">{q.schemeLines.map((x, i) => <li key={i}><MathText text={x} /></li>)}</ul>
            </div>
          )}
          {q.feedback && (
            <div>
              <p className="font-medium text-ink">Feedback</p>
              <p className="text-ink"><MathText text={q.feedback} /></p>
            </div>
          )}
          {lost > 0 && !skipped && <SaveToNotebook jobId={jobId} questionId={q.questionId} label={q.label} />}
        </div>
      )}
    </div>
  );
}
