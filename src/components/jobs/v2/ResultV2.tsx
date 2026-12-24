'use client';

import PaperWalkthrough from '@/components/video/PaperWalkthrough';
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Button, ButtonLink, Callout, Card, Sheet } from '@/ui/v2';
import { jobService } from '@/services/jobService';
import { myPaperService } from '@/services/myPaperService';
import type { JobResult, Workspace } from '@/types/marking';
import MathText from '@/components/workspace/MathText';
import { useLoad } from '@/components/mypapers/useLoad';
import { usePhone, useReducedMotion } from '@/components/v2student/useV2';
import AttemptReport from './AttemptReport';
import CoachDiagramView from '../CoachDiagram';
import MarkedScript, { workByQuestion } from './MarkedScript';
import QuestionGrid from './QuestionGrid';
import ScoreBlock from './ScoreBlock';
import WhyPanel from './WhyPanel';
import { defaultSelection, notSubmittedCount, resultState, reviewCount, SEEN_KEY } from './resultModel';

/** First view of this result on this device: the score counts up and the pen strokes draw on, once. */
function useFirstView(jobId: string, reduced: boolean): boolean {
  const [first] = useState(() => {
    try {
      return !window.localStorage.getItem(SEEN_KEY(jobId));
    } catch {
      return false;
    }
  });
  useEffect(() => {
    try {
      window.localStorage.setItem(SEEN_KEY(jobId), '1');
    } catch {
      /* private mode: the animation may replay, that is all */
    }
  }, [jobId]);
  return first && !reduced;
}

/** Result screen (v2): marked script, score, question grid, why-panel (side, below or bottom sheet), notebook action. */
export default function ResultV2({ jobId }: { jobId: string }) {
  const { data, loading, error, reload } = useLoad<JobResult>(() => jobService.getResult(jobId), [jobId]);
  if (loading && !data) {
    return (
      <p role="status" className="py-10 text-center text-ink-soft">
        Loading your result...
      </p>
    );
  }
  if (error || !data) {
    return (
      <Callout tone="pen" title="We could not load your result">
        {error ?? 'Please try again in a moment.'}
        <div className="mt-3">
          <Button variant="secondary" onClick={reload}>
            Try again
          </Button>
        </div>
      </Callout>
    );
  }
  return <ResultBody jobId={jobId} r={data} />;
}

function ResultBody({ jobId, r }: { jobId: string; r: JobResult }) {
  const reduced = useReducedMotion();
  const phone = usePhone();
  const first = useFirstView(jobId, reduced);
  const [selected, setSelected] = useState<string | null>(() => defaultSelection(r));
  const [sheet, setSheet] = useState(false);
  const [saved, setSaved] = useState<Set<string>>(new Set());
  const [notebookFor, setNotebookFor] = useState<string | null>(null);
  const [ws, setWs] = useState<Workspace | null>(null);
  const headingId = useId();
  const panelHeading = useRef<HTMLDivElement>(null);

  // the student's own working and the question text are a bonus: the result stands without them
  useEffect(() => {
    let live = true;
    myPaperService
      .getWorkspace(r.paperId)
      .then((w) => live && setWs(w))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [r.paperId]);
  const work = useMemo(() => workByQuestion(ws), [ws]);

  const current = r.perQuestion.find((q) => q.questionId === selected) ?? null;
  const select = useCallback(
    (id: string) => {
      setSelected(id);
      if (phone) setSheet(true);
      else requestAnimationFrame(() => panelHeading.current?.querySelector<HTMLElement>('h2')?.focus({ preventScroll: false }));
    },
    [phone],
  );

  const state = resultState(r);
  const review = reviewCount(r);
  const skipped = notSubmittedCount(r);

  return (
    <div className="v2s-page" data-testid="result-v2" data-state={state}>
      <header>
        <h1 className="font-serif text-step-3 font-bold">Your result</h1>
      </header>

      <ScoreBlock r={r} animate={first} />

      <div className="flex flex-col gap-3">
        {r.schemeSource === 'AI' ? (
          <Callout tone="caution" title="Marked with a scheme written by AI">
            This paper was marked with a scheme written by AI, not the official one, so the marks may differ from the exam board&apos;s. Check the scheme lines under each question.
          </Callout>
        ) : null}
        {review > 0 ? (
          <Callout tone="review" title={review === 1 ? '1 question needs a second look' : `${review} questions need a second look`}>
            We were not fully sure about {review === 1 ? 'this mark' : 'these marks'}. They are marked with a wavy underline below.
          </Callout>
        ) : null}
        {state === 'full' ? (
          <Callout tone="positive" title="Full marks on everything you submitted">
            Every mark available on the questions you answered was awarded.
          </Callout>
        ) : null}
        {state === 'empty' ? (
          <Callout tone="info" title="Nothing was submitted">
            None of the questions had an answer, so nothing was marked and no score is shown.
          </Callout>
        ) : null}
        {skipped > 0 && state !== 'empty' ? (
          <Callout tone="info" title={skipped === 1 ? '1 question was not submitted' : `${skipped} questions were not submitted`}>
            {skipped === 1 ? 'It is' : 'They are'} left out of your total instead of counting as zero.
          </Callout>
        ) : null}
      </div>

      <QuestionGrid questions={r.perQuestion} selected={selected} onSelect={select} />

      <div className="v2s-res-grid">
        <MarkedScript questions={r.perQuestion} work={work} selected={selected} onSelect={select} draw={first} saved={saved} onNotebook={(id) => { setNotebookFor(id); select(id); }} />
        {!phone && current ? (
          <aside className="v2s-why v2s-why-inline" aria-label="Why this mark" data-testid="why-inline">
            <Card elevated className="flex flex-col gap-3">
              <div ref={panelHeading}>
                <WhyPanel key={current.questionId} q={current} jobId={jobId} paperId={Number(r.paperId)} headingId={headingId} saved={saved.has(current.questionId)} notebookOpen={notebookFor === current.questionId} onSaved={() => setSaved((s) => new Set(s).add(current.questionId))} />
              </div>
            </Card>
          </aside>
        ) : null}
      </div>

      <Sheet open={phone && sheet && !!current} onClose={() => setSheet(false)} title="Why this mark">
        {current ? (
          <WhyPanel key={current.questionId} q={current} jobId={jobId} paperId={Number(r.paperId)} headingId={`${headingId}-s`} saved={saved.has(current.questionId)} notebookOpen={notebookFor === current.questionId} onSaved={() => setSaved((s) => new Set(s).add(current.questionId))} />
        ) : null}
      </Sheet>

      <PaperWalkthrough paperId={Number(r.paperId)} jobId={jobId} questions={r.perQuestion} />
      <Coach r={r} />
      <AttemptReport paperId={r.paperId} />
      <p className="text-step--1 text-ink-soft">AI marking can be wrong. If a mark looks off, check the scheme lines and the reasons.</p>
    </div>
  );
}

function Coach({ r }: { r: JobResult }) {
  const labelOf = (qid: string) => r.perQuestion.find((q) => q.questionId === qid)?.label ?? '?';
  const c = r.coach;
  if (!c.summary && !c.practiceTopics.length && !c.diagrams.length) return null;
  return (
    <Card aria-labelledby="v2-coach-h" role="region" className="flex flex-col gap-3 sm:p-6">
      <h2 id="v2-coach-h" className="font-serif text-step-2 font-semibold">
        What to do next
      </h2>
      {c.summary ? (
        <p className="max-w-prose">
          <MathText text={c.summary} />
        </p>
      ) : null}
      {c.practiceTopics.length > 0 ? (
        <div>
          <h3 className="font-semibold">Practise next</h3>
          <ul className="mt-1 list-disc pl-5">
            {c.practiceTopics.map((t) => (
              <li key={t.topic}>
                <strong>{t.topic}</strong>
                {t.reason ? <>: <MathText text={t.reason} /></> : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {c.diagrams.length > 0 ? (
        <div className="flex flex-col gap-2">
          {c.diagrams.map((d, i) => (
            <CoachDiagramView key={`${d.questionId}-${i}`} diagram={d} label={labelOf(d.questionId)} />
          ))}
        </div>
      ) : null}
      <div>
        <ButtonLink href="/notebook" variant="secondary">
          Open my notebook
        </ButtonLink>
      </div>
    </Card>
  );
}
