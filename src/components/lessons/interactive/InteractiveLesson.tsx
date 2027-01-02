'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { rememberReturn } from '@/components/community/returnTo';
import { useAuth } from '@/context/AuthContext';
import { studyService, type LessonWork, type Marked, type StudyLessonContent } from '@/services/studyService';
import { Button, ButtonLink } from '@/ui/v2/Button';
import { LINES } from './lines';
import { SCENES } from './scenes';
import Written from './Written';

const CARD = 'rounded-t-lg border border-line bg-surface-raised p-4 md:p-6';
/** This many parts can be tried before an account is needed. */
const OPEN_PARTS = 2;
const EMPTY: LessonWork = { attemptsAllowed: 2, marked: [], parts: [], questions: {} };
const ALL = [...SCENES.map((s) => ({ id: s.id, name: s.name })), { id: 'written', name: 'Write it' }];

/** A lesson that talks, stops and hands over: short animated parts, then written questions that are marked. */
export default function InteractiveLesson({ lesson, subject, slug }: { lesson: StudyLessonContent; subject: string; slug: string }) {
  const { user } = useAuth();
  const [at, setAt] = useState(0);
  const [work, setWork] = useState<LessonWork>(EMPTY);
  const [done, setDone] = useState<string[]>([]);
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [run, setRun] = useState(0);
  const audio = useRef<HTMLAudioElement>(null);
  const guestKey = `lesson-parts:${subject}/${slug}`;

  useEffect(() => {
    let gone = false;
    let guest: string[] = [];
    try { guest = JSON.parse(localStorage.getItem(guestKey) ?? '[]'); } catch { /* storage blocked */ }
    setDone((d) => [...new Set([...d, ...guest])]);
    if (!user) return;
    // what was done before signing in goes to the account
    Promise.all(guest.map((p) => studyService.finishPart(subject, slug, p)))
      .then(() => { try { localStorage.removeItem(guestKey); } catch { /* nothing to clear */ } return studyService.work(subject, slug); })
      .then((w) => { if (!gone) { setWork(w); setDone((d) => [...new Set([...d, ...w.parts])]); } })
      .catch(() => { /* the lesson still works; marking will say what is wrong */ });
    return () => { gone = true; };
  }, [user, subject, slug, guestKey]);

  const part = ALL[at];
  const scene = SCENES[at];
  const locked = !user && at >= OPEN_PARTS;

  const finish = useCallback(() => {
    const id = ALL[at].id;
    setDone((d) => {
      if (d.includes(id)) return d;
      if (user) studyService.finishPart(subject, slug, id).catch(() => { /* saved next time it is finished */ });
      else { try { localStorage.setItem(guestKey, JSON.stringify([...d, id])); } catch { /* storage blocked */ } }
      return [...d, id];
    });
  }, [at, user, subject, slug, guestKey]);

  const go = (i: number) => { audio.current?.pause(); setAt(i); setT(0); setPlaying(false); setRun((r) => r + 1); };
  const play = () => {
    const a = audio.current;
    if (!a) return;
    if (!a.paused) { a.pause(); return; }
    if (a.ended) { a.currentTime = 0; setRun((r) => r + 1); }
    a.play()?.catch(() => { /* no sound available: the caption carries the words */ });
  };

  const marked = (key: string, m: Marked) => setWork((w) => {
    const was = w.questions[key];
    return { ...w, questions: { ...w.questions, [key]: { used: (was?.used ?? 0) + 1, best: Math.max(was?.best ?? 0, m.awarded), max: m.max, last: m } } };
  });

  const total = work.marked.length;
  const tried = Object.keys(work.questions).length;

  return (
    <>
      <nav aria-label="Parts of the lesson" className="grid grid-cols-3 gap-2 sm:grid-cols-5">
        {ALL.map((p, i) => (
          <button key={p.id} type="button" onClick={() => go(i)} aria-current={i === at ? 'step' : undefined}
            className={`v2-focus min-h-[44px] border-t-4 pt-1 text-left text-step--1 font-semibold ${i === at ? 'border-accent text-ink' : done.includes(p.id) ? 'border-positive text-ink-soft' : 'border-line text-ink-soft'}`}>
            {done.includes(p.id) ? '✓ ' : ''}{p.name}
          </button>
        ))}
      </nav>

      {locked ? (
        <div className={CARD}>
          <h2 className="font-serif text-step-2 font-bold text-ink">Sign in to carry on</h2>
          <p className="my-3 text-ink">The rest of this lesson is free too. With an account your progress is saved and your handwritten answers are marked.</p>
          <div className="flex flex-wrap gap-3" onClickCapture={() => rememberReturn(`/lessons/library/${subject}/${slug}`)}>
            <ButtonLink href="/register">Create a free account</ButtonLink>
            <ButtonLink href="/login" variant="secondary">Sign in</ButtonLink>
          </div>
        </div>
      ) : (
        <section className={`${CARD} flex flex-col items-center gap-3 text-center`} aria-label={part.name}>
          {/* the caption below carries the same words */}
          <audio ref={audio} key={part.id} src={`/lessons/cambridge-p1-01/${part.id}.mp3`} preload="auto"
            onTimeUpdate={(e) => setT(e.currentTarget.currentTime)} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} />
          <div className="flex w-full items-start gap-3 rounded-t-md bg-surface-sunken p-3 text-left">
            <Button onClick={play} className="shrink-0 whitespace-nowrap">{playing ? '❚❚ Pause' : '▶ Listen'}</Button>
            <p className="text-step-0 text-ink">{LINES[part.id]}</p>
          </div>
          {scene ? (
            <scene.Scene key={`${scene.id}-${run}`} t={t} done={finish} steps={lesson.steps} scope={`${subject}/${slug}`} />
          ) : (
            <div className="w-full text-left">
              <Written lesson={lesson} subject={subject} slug={slug} work={work} onMarked={(k, m) => { marked(k, m); if (tried + 1 >= total) finish(); }} />
            </div>
          )}
          {at + 1 < ALL.length && <Button disabled={!done.includes(part.id)} onClick={() => go(at + 1)}>Next: {ALL[at + 1].name} →</Button>}
        </section>
      )}

      <p className="text-step-0 text-ink-soft">
        {done.filter((d) => d !== 'written').length} of {SCENES.length} parts done · {tried} of {total} handwritten questions marked
        {user && <> · <Link href="/lessons/progress" className="v2-focus font-semibold text-accent underline" data-inline-link>My lesson progress</Link></>}
      </p>

      <details className={CARD}>
        <summary className="v2-focus min-h-[44px] cursor-pointer font-serif text-step-2 font-bold text-ink">Revise: notes, worked examples and common mistakes</summary>
        {lesson.notes.map((n) => (
          <div key={n.heading} className="mt-4">
            <h3 className="font-serif text-step-1 font-bold text-ink">{n.heading}</h3>
            {n.body.map((p) => <p key={p} className="mt-2 whitespace-pre-line text-ink">{p}</p>)}
          </div>
        ))}
        <h3 className="mt-4 font-serif text-step-1 font-bold text-ink">Worked examples</h3>
        {lesson.worked.map((w) => (
          <div key={w.question} className="mt-2"><p className="font-semibold text-ink">{w.question}</p>{w.solution.map((l) => <p key={l} className="text-ink">{l}</p>)}</div>
        ))}
        <h3 className="mt-4 font-serif text-step-1 font-bold text-ink">Where students slip</h3>
        {lesson.traps.map((m) => (
          <div key={m.mistake} className="mt-2"><p className="font-semibold text-pen">{m.mistake}</p><p className="text-ink">{m.fix}</p></div>
        ))}
      </details>
    </>
  );
}
