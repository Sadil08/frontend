'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { studyService, type StudyCatalog, type StudyLessonContent } from '@/services/studyService';
import { Button } from '@/ui/v2/Button';
import { Notes, SchemeQuestion, StepCard } from './LessonPlayer';
import InteractiveLesson from './interactive/InteractiveLesson';
import Unlock from './Unlock';

const CARD = 'rounded-t-lg border border-line bg-surface-raised p-4 md:p-6';
const H2 = 'font-serif text-step-2 font-bold text-ink';
const INTERACTIVE = 'cambridge-p1/01-completing-the-square';
const NOT_APPROVED: Record<string, string> = {
  Cambridge: 'Cambridge has not approved, and is not involved with, this lesson.',
  Edexcel: 'Pearson Edexcel has not approved, and is not involved with, this lesson.',
  SAT: 'College Board has not approved, and is not involved with, this lesson. SAT is its trademark.',
  ACCA: 'ACCA has not approved, and is not involved with, this lesson. ACCA is its registered trademark.',
};

export default function LibraryLesson({ subject, slug }: { subject: string; slug: string }) {
  const [catalog, setCatalog] = useState<StudyCatalog | null>(null);
  const [lesson, setLesson] = useState<StudyLessonContent | null>(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(() => { studyService.catalog().then(setCatalog); }, []);
  useEffect(load, [load]);

  const entry = catalog?.subjects.find((s) => s.id === subject);
  const index = entry ? entry.lessons.findIndex((l) => l.slug === slug) : -1;
  const summary = index >= 0 ? entry!.lessons[index] : undefined;
  const open = !!summary && (summary.free || entry!.unlocked);
  useEffect(() => {
    if (!open) return;
    studyService.lesson(subject, slug).then(setLesson).catch(() => setFailed(true));
  }, [open, subject, slug]);

  if (!catalog) return <p className="text-ink-soft">Loading…</p>;
  if (!entry || !summary) return <p className="text-ink">This lesson is not available. <Link href="/lessons" className="font-semibold text-accent underline">All lessons</Link></p>;
  const next = entry.lessons[index + 1];
  return (
    <div className="flex flex-col gap-4">
      <header>
        <p className="text-step--1 font-semibold text-accent">{entry.exam} · {entry.title} · lesson {summary.number} of {entry.lessons.length}</p>
        <h1 className="mt-1 font-serif text-step-4 font-bold text-ink">{summary.title}</h1>
        <p className="mt-2 text-step-0 text-ink-soft">{summary.summary}</p>
      </header>
      {!open && <div className={CARD}><p className="mb-3 text-ink">This lesson is part of the paid subject.</p><Unlock subject={subject} title={entry.title} price={catalog.priceCredits} onDone={load} /></div>}
      {open && failed && <p className="text-pen">The lesson did not load. Please refresh.</p>}
      {open && lesson && `${subject}/${slug}` === INTERACTIVE && <InteractiveLesson lesson={lesson} subject={subject} slug={slug} />}
      {open && lesson && `${subject}/${slug}` !== INTERACTIVE && <Body lesson={lesson} slug={`${subject}-${slug}`} />}
      <nav aria-label="Lessons" className="flex flex-wrap gap-6">
        <Link href="/lessons" className="v2-focus inline-flex min-h-[44px] items-center font-semibold text-accent underline">All lessons</Link>
        {next && <Link href={`/lessons/library/${subject}/${next.slug}`} className="v2-focus inline-flex min-h-[44px] items-center font-semibold text-accent underline">Next: {next.title}</Link>}
      </nav>
      <p className="text-step--1 text-ink-soft">{NOT_APPROVED[entry.exam]}</p>
    </div>
  );
}

function Body({ lesson, slug }: { lesson: StudyLessonContent; slug: string }) {
  const [step, setStep] = useState(0);
  return (
    <>
      <section className={CARD}>
        <h2 className={H2}>You will be able to</h2>
        <ul className="mt-2 list-disc pl-5 text-ink">{lesson.goals.map((g) => <li key={g}>{g}</li>)}</ul>
      </section>
      {lesson.notes.map((n) => (
        <section key={n.heading} className={CARD}>
          <h2 className={H2}>{n.heading}</h2>
          {n.body.map((p, i) => <p key={i} className="mt-2 whitespace-pre-line text-step-0 text-ink">{p}</p>)}
        </section>
      ))}
      {lesson.formulae.length > 0 && (
        <section className={CARD}>
          <h2 className={H2}>Formulae</h2>
          <ul className="mt-2 list-none p-0">
            {lesson.formulae.map((f) => (
              <li key={f.formula} className="border-t border-line py-2">
                <p className="font-serif text-step-1 text-ink">{f.formula}</p>
                <p className="text-step--1 text-ink-soft">{f.given_in_exam ? 'Given in the exam' : 'Learn it'}{f.note ? ` · ${f.note}` : ''}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className={CARD}>
        <h2 className={H2}>Worked examples</h2>
        {lesson.worked.map((w) => (
          <Reveal key={w.question} question={w.question} button="Show the working">
            {w.solution.map((line, i) => <p key={i} className="text-ink">{line}</p>)}
          </Reveal>
        ))}
      </section>
      <section className={CARD}>
        <h2 className={H2}>Where students slip</h2>
        {lesson.traps.map((t) => (
          <div key={t.mistake} className="mt-3">
            <p className="font-semibold text-pen">{t.mistake}</p>
            <p className="text-ink">{t.fix}</p>
          </div>
        ))}
      </section>
      <h2 className={H2}>Check as you go</h2>
      {step < lesson.steps.length ? (
        <StepCard key={step} step={lesson.steps[step]} n={step + 1} of={lesson.steps.length} onNext={() => setStep(step + 1)} />
      ) : (
        <div className={CARD}><p className="text-positive">All steps done.</p><Button variant="secondary" className="mt-2" onClick={() => setStep(0)}>Do them again</Button></div>
      )}
      <section className={CARD}>
        <h2 className={H2}>Practice</h2>
        {lesson.practice.map((q, i) => (
          <Reveal key={q.question} question={`${i + 1}. ${q.question}`} tag={q.level} button="Show the answer">
            <p className="font-semibold text-ink">{q.answer}</p>
            {q.solution.map((line, j) => <p key={j} className="text-ink">{line}</p>)}
          </Reveal>
        ))}
      </section>
      <h2 className={H2}>Exam-style questions</h2>
      <p className="text-step-0 text-ink-soft">Write your full working on paper first. Then show the mark scheme and tick what you earned.</p>
      {lesson.exam.map((q, i) => <SchemeQuestion key={q.question} n={i + 1} q={q} />)}
      <Notes slug={slug} />
    </>
  );
}

function Reveal({ question, tag, button, children }: { question: string; tag?: string; button: string; children: React.ReactNode }) {
  const [shown, setShown] = useState(false);
  return (
    <div className="mt-3 border-t border-line pt-3">
      <p className="whitespace-pre-line text-ink">{question} {tag && <span className="text-step--1 text-ink-soft">({tag})</span>}</p>
      {shown ? <div className="mt-2 rounded-t-md bg-surface-sunken p-3">{children}</div> : <Button variant="secondary" className="mt-2" onClick={() => setShown(true)}>{button}</Button>}
    </div>
  );
}
