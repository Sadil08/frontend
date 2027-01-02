'use client';

import { useState } from 'react';
import { studyService, type LessonWork, type Marked, type StudyLessonContent } from '@/services/studyService';
import MathText from '@/components/workspace/MathText';
import { Button } from '@/ui/v2/Button';
import Notepad from './Notepad';
import WritingPad from './WritingPad';

/** The server's own words when it refuses; a plain line otherwise. */
function reasonOf(e: unknown): string {
  const r = (e as { response?: { data?: { message?: string; error?: string } } }).response;
  const said = r?.data?.message ?? r?.data?.error;
  return said && said.includes(' ') ? said : 'We could not mark that just now. Please try again.';
}

/** Every written question of the lesson, each answered by hand and marked, twice at most. */
export default function Written({ lesson, subject, slug, work, onMarked }: {
  lesson: StudyLessonContent; subject: string; slug: string; work: LessonWork; onMarked: (key: string, m: Marked) => void;
}) {
  const questions = [
    ...lesson.practice.map((q, i) => ({ key: `p${i}`, text: q.question, max: q.level === 'easy' ? 1 : 2, label: q.level, model: [q.answer, ...q.solution] })),
    ...lesson.exam.map((q, i) => ({ key: `e${i}`, text: q.question, max: q.scheme.reduce((sum, s) => sum + s.marks, 0), label: 'exam style', model: q.scheme.map((s) => `${s.text} [${s.marks}]`) })),
  ];
  const [at, setAt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const [model, setModel] = useState(false);
  const q = questions[at];
  const state = work.questions[q.key];
  const byAi = work.marked.includes(q.key);
  const left = work.attemptsAllowed - (state?.used ?? 0);
  const go = (i: number) => { setAt(i); setProblem(''); setModel(false); };

  const mark = async (png: string) => {
    setBusy(true);
    setProblem('');
    try {
      onMarked(q.key, await studyService.mark(subject, slug, q.key, png));
    } catch (e) {
      setProblem(reasonOf(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Questions">
        {questions.map((x, i) => {
          const s = work.questions[x.key];
          return (
            <button key={x.key} type="button" disabled={busy} onClick={() => go(i)} aria-current={i === at}
              className={`v2-focus min-h-[44px] min-w-[44px] rounded-t-md border px-2 text-step--1 font-semibold ${i === at ? 'border-accent text-accent' : 'border-line text-ink-soft'}`}>
              {i + 1}{s && <span className={s.best === s.max ? 'text-positive' : 'text-pen'}> {s.best}/{s.max}</span>}
            </button>
          );
        })}
      </div>
      <p className="whitespace-pre-line text-step-1 text-ink"><b>{at + 1}.</b> {q.text}</p>
      <p className="text-step--1 text-ink-soft">{q.max} {q.max === 1 ? 'mark' : 'marks'} · {q.label} · {byAi ? `marked by AI · ${left} of ${work.attemptsAllowed} attempts left` : 'check it yourself'}</p>
      {!byAi ? <Notepad key={q.key} id={`${subject}/${slug}:${q.key}`} /> : left > 0 ? <WritingPad key={`${q.key}-${state?.used ?? 0}`} busy={busy} onMark={mark} /> : <p className="font-semibold text-ink">You have used both attempts.</p>}
      <p role="alert" className="text-step-0 text-pen">{problem}</p>
      {byAi && state && <Result m={state.last} />}
      {(!byAi || state || left <= 0) && (model
        ? <div className="rounded-t-md bg-surface-sunken p-3">{q.model.map((l) => <p key={l} className="text-ink">{l}</p>)}</div>
        : <Button variant="secondary" className="self-start" onClick={() => setModel(true)}>Show the model answer</Button>)}
      {at + 1 < questions.length && <Button variant="secondary" className="self-end" disabled={busy} onClick={() => go(at + 1)}>Next question →</Button>}
    </div>
  );
}

function Result({ m }: { m: Marked }) {
  return (
    <div role="status" className="rounded-t-md border border-line p-3">
      <p className="font-serif text-step-2 font-bold text-pen">{m.awarded} / {m.max}</p>
      <p className="mt-1 text-step--1 font-semibold text-ink-soft">What we read</p>
      <ol className="list-decimal pl-6 text-ink">{m.lines.map((l, i) => <li key={i}><MathText text={l} /></li>)}</ol>
      <ul className="mt-2 list-none p-0 text-pen">
        {m.reasons.map((r, i) => <li key={i}><MathText text={r} />{m.evidence[i] ? <span className="text-ink-soft"> (line {m.evidence[i]})</span> : null}</li>)}
      </ul>
      {m.feedback && <MathText className="mt-2 text-ink" text={m.feedback} />}
    </div>
  );
}
