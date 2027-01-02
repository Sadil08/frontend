'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Button, ButtonLink } from '@/ui/v2/Button';
import { totalMarks, type ExamQuestion, type Lesson, type Step } from '@/content/lessons';

const CARD = 'rounded-t-lg border border-line bg-surface-raised p-4 md:p-6';

/** One step at a time: read, answer, learn why. Then exam-style questions marked against a scheme by the student. */
export default function LessonPlayer({ lesson }: { lesson: Lesson }) {
  const [step, setStep] = useState(0);
  const done = step >= lesson.steps.length;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-1.5" role="progressbar" aria-label="Lesson progress" aria-valuemin={0} aria-valuemax={lesson.steps.length} aria-valuenow={step}>
        {lesson.steps.map((s, i) => (
          <span key={s.title} className={`h-2 flex-1 rounded-full ${i < step ? 'bg-positive' : 'bg-line'}`} />
        ))}
      </div>
      {done ? (
        <>
          <h2 className="font-serif text-step-2 font-bold text-ink">Now try it the exam way</h2>
          <p className="text-step-0 text-ink-soft">Write your full working on paper first. Then show the mark scheme and tick each mark you earned.</p>
          {lesson.finalQuestions.map((q, i) => <SchemeQuestion key={q.question} n={i + 1} q={q} />)}
          <div className="flex flex-col gap-3 sm:flex-row">
            <ButtonLink href="/register" size="lg">Get your own paper marked</ButtonLink>
            <Button variant="secondary" size="lg" onClick={() => setStep(0)}>Start the lesson again</Button>
          </div>
          <Link href="/lessons" className="v2-focus inline-flex min-h-[44px] items-center font-semibold text-accent underline">All lessons</Link>
        </>
      ) : (
        <StepCard key={step} step={lesson.steps[step]} n={step + 1} of={lesson.steps.length} onNext={() => setStep(step + 1)} />
      )}
      <Notes slug={lesson.slug} />
    </div>
  );
}

export function StepCard({ step, n, of, onNext }: { step: Step; n: number; of: number; onNext: () => void }) {
  const [picked, setPicked] = useState<number | null>(null);
  const right = picked === step.answer;
  return (
    <section className={CARD} aria-labelledby="step-h">
      <p className="text-step--1 font-semibold text-ink-soft">Step {n} of {of}</p>
      <h2 id="step-h" className="mt-1 font-serif text-step-2 font-bold text-ink">{step.title}</h2>
      {step.body.map((p) => <p key={p} className="mt-2 text-step-0 text-ink">{p}</p>)}
      <p className="mt-4 font-semibold text-ink">{step.question}</p>
      <div className="mt-2 flex flex-col gap-2">
        {step.choices.map((c, i) => (
          <button
            key={c.text}
            type="button"
            aria-pressed={picked === i}
            disabled={right}
            onClick={() => setPicked(i)}
            className={`v2-focus min-h-[48px] rounded-t-md border-2 px-4 py-2 text-left text-step-0 text-ink ${picked === i ? (right ? 'border-positive' : 'border-pen') : 'border-line'}`}
          >
            {c.text}{picked === i ? (right ? ' ✓' : ' ✗') : ''}
          </button>
        ))}
      </div>
      <p aria-live="polite" className={`mt-3 text-step-0 ${right ? 'text-positive' : 'text-pen'}`}>
        {picked === null ? '' : step.choices[picked].why}
      </p>
      {right && <Button className="mt-3" size="lg" onClick={onNext}>{n === of ? 'Exam-style questions' : 'Next step'}</Button>}
    </section>
  );
}

export function SchemeQuestion({ q, n }: { q: ExamQuestion; n: number }) {
  const [shown, setShown] = useState(false);
  const [ticked, setTicked] = useState<number[]>([]);
  const got = ticked.reduce((sum, i) => sum + q.scheme[i].marks, 0);
  return (
    <section className={CARD}>
      <p className="font-semibold text-ink">{n}. {q.question} <span className="text-ink-soft">[{totalMarks(q)} marks]</span></p>
      {shown ? (
        <>
          <ul className="mt-3 list-none p-0">
            {q.scheme.map((s, i) => (
              <li key={i}>
                <label className="flex min-h-[44px] items-center gap-3 text-step-0 text-ink">
                  <input type="checkbox" className="h-5 w-5 shrink-0" checked={ticked.includes(i)} onChange={() => setTicked((t) => (t.includes(i) ? t.filter((x) => x !== i) : [...t, i]))} />
                  <span>{s.text} <span className="text-ink-soft">({s.marks})</span></span>
                </label>
              </li>
            ))}
          </ul>
          <p className="mt-2 font-serif text-step-1 font-bold text-pen" aria-live="polite">{got} / {totalMarks(q)}</p>
        </>
      ) : (
        <Button variant="secondary" className="mt-3" onClick={() => setShown(true)}>Show the mark scheme</Button>
      )}
    </section>
  );
}

/** Notes stay in this browser only; nothing is sent to us. */
export function Notes({ slug }: { slug: string }) {
  const key = `lesson-notes:${slug}`;
  const [text, setText] = useState('');
  useEffect(() => {
    try { setText(window.localStorage.getItem(key) ?? ''); } catch { /* storage blocked: notes last until the page closes */ }
  }, [key]);
  return (
    <label className={`${CARD} flex flex-col gap-2`}>
      <span className="font-serif text-step-1 font-semibold text-ink">Your notes</span>
      <textarea
        rows={4}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          try { window.localStorage.setItem(key, e.target.value); } catch { /* see above */ }
        }}
        className="v2-focus w-full rounded-t-md border border-line bg-surface p-3 text-step-0 text-ink"
        placeholder="Write it in your own words"
      />
      <span className="text-step--1 text-ink-soft">Saved on this device only.</span>
    </label>
  );
}
