'use client';

import { useEffect, useRef, useState } from 'react';
import MathText from '@/components/workspace/MathText';
import { useI18n } from '@/i18n';
import { explanationService, type Explanation, type Scene } from '@/services/explanationService';
import { Button } from '@/ui/v2/Button';
import Animation, { phase } from './kits';

/** How long a scene stays when there is no voice to wait for. */
export const sceneMs = (say: string) => Math.max(3000, say.split(/\s+/).length * 380);

/** A line of working often arrives as bare LaTeX, without the $ signs: then the whole line is maths. */
export const asMath = (line: string) => (!line.includes('$') && /\\[a-zA-Z]+|[\^_]|^\s*=/.test(line) ? `$${line}$` : line);

/** The AI sometimes breaks one $...$ formula across two lines. A line with an unclosed $ is joined to the next, so each formula is drawn whole. */
export function joinSplitMath(lines: string[]): string[] {
  const dollars = (l: string) => (l.replace(/\\\$/g, '').match(/\$/g) ?? []).length;
  const out: string[] = [];
  let open: string | null = null;
  for (const l of lines) {
    if (open !== null) {
      open = `${open} ${l}`;
      if (dollars(open) % 2 === 0) {
        out.push(open);
        open = null;
      }
    } else if (dollars(l) % 2 === 1) {
      open = l;
    } else {
      out.push(l);
    }
  }
  if (open !== null) out.push(open.replace(/\$/g, ''));
  return out;
}

const stillPictures = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Fits the points into the box and draws the curve as the scene goes on; axes are drawn where zero falls inside. */
function Graph({ points, p }: { points: [number, number][]; p: number }) {
  const xs = points.map((q) => q[0]);
  const ys = points.map((q) => q[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const X = (x: number) => 10 + ((x - x0) / (x1 - x0 || 1)) * 300;
  const Y = (y: number) => 150 - ((y - y0) / (y1 - y0 || 1)) * 140;
  return (
    <svg viewBox="0 0 320 160" className="mx-auto block h-auto w-full max-w-md text-ink-soft" role="img" aria-label="Graph">
      {y0 <= 0 && y1 >= 0 ? <path d={`M10 ${Y(0)}H310`} stroke="currentColor" fill="none" /> : null}
      {x0 <= 0 && x1 >= 0 ? <path d={`M${X(0)} 8V152`} stroke="currentColor" fill="none" /> : null}
      <path className="text-accent" d={points.map((q, i) => `${i ? 'L' : 'M'}${X(q[0]).toFixed(1)} ${Y(q[1]).toFixed(1)}`).join(' ')} stroke="currentColor" strokeWidth="3" fill="none" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - phase(p, 0, 0.8)} />
    </svg>
  );
}

/**
 * Plays a script: each scene's picture moves in step with its spoken line. The voice was made with the video and
 * is fetched scene by scene; without it (or with sound off) the scenes run on a clock and the words are read.
 */
export default function ExplanationPlayer({ explanation }: { explanation: Explanation }) {
  const { t } = useI18n();
  const { title, scenes } = explanation.script;
  const [at, setAt] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [started, setStarted] = useState(false);
  const [sound, setSound] = useState(true);
  const [progress, setProgress] = useState(0);
  const scene: Scene = scenes[at];
  const last = at >= scenes.length - 1;
  const spoken = scenes.some((s) => s.audio);

  const player = useRef<HTMLAudioElement | null>(null);
  const urls = useRef<(Promise<string> | undefined)[]>([]);
  const position = useRef(0); // how far into this scene, 0..1, so that pausing keeps its place

  const sourceOf = (i: number) => {
    urls.current[i] ??= explanationService.audio(explanation.id, i).then((blob) => URL.createObjectURL(blob));
    return urls.current[i] as Promise<string>;
  };

  useEffect(() => {
    const made = urls.current;
    const element = player;
    return () => {
      element.current?.pause();
      made.forEach((u) => u?.then((url) => URL.revokeObjectURL(url), () => undefined));
    };
  }, []);

  const go = (i: number) => {
    position.current = 0;
    setProgress(0);
    setAt(i);
  };

  useEffect(() => {
    if (!playing) return;
    let cancelled = false;
    let timer: ReturnType<typeof setInterval> | undefined;
    const move = (to: number) => {
      position.current = Math.min(1, to);
      setProgress(position.current);
    };
    const finish = () => {
      if (cancelled) return;
      cancelled = true;
      clearInterval(timer);
      move(1);
      if (last) setPlaying(false);
      else go(at + 1);
    };
    const onClock = () => {
      const ms = scene.seconds ? scene.seconds * 1000 + 400 : sceneMs(scene.say);
      const from = Date.now() - position.current * ms;
      timer = setInterval(() => {
        const done = (Date.now() - from) / ms;
        move(done);
        if (done >= 1) finish();
      }, 50);
    };
    if (sound && scene.audio) {
      sourceOf(at).then(
        (url) => {
          if (cancelled) return;
          const audio = (player.current ??= new Audio());
          if (audio.dataset.scene !== String(at)) {
            audio.src = url;
            audio.dataset.scene = String(at);
          }
          if (position.current === 0 || audio.ended) audio.currentTime = 0;
          audio.onended = finish;
          audio.play()?.then(
            () => {
              if (cancelled) return;
              timer = setInterval(() => move(audio.duration ? audio.currentTime / audio.duration : 0), 50);
            },
            () => !cancelled && onClock(),
          );
          if (!last && scenes[at + 1].audio) sourceOf(at + 1).catch(() => undefined);
        },
        () => {
          urls.current[at] = undefined; // try again next time
          if (!cancelled) onClock();
        },
      );
    } else {
      onClock();
    }
    return () => {
      cancelled = true;
      clearInterval(timer);
      player.current?.pause();
    };
  }, [playing, sound, at, last, scene]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggle = () => {
    if (!playing && last && position.current >= 1) go(0);
    setStarted(true);
    setPlaying((v) => !v);
  };
  // Before the first play, and for people who turn motion off, each scene is shown finished.
  const p = !started || stillPictures() ? 1 : progress;
  const shown = joinSplitMath(scene.lines);
  const lines = shown.map((l, i) => (
    <div key={`${at}-${i}`} className={`text-center font-hand text-step-3 text-ink transition-opacity ${p >= (i / (shown.length + 1)) * 0.9 ? 'opacity-100' : 'opacity-0'}`}>
      <MathText text={asMath(l)} />
    </div>
  ));

  return (
    <section aria-label={title.replace(/\$/g, '')} className="flex flex-col gap-3">
      <h3 className="m-0 font-serif text-step-2 font-semibold text-ink"><MathText text={title} /></h3>
      {scene.show || scene.lines.length || scene.points ? (
        <div className="flex min-h-[12rem] flex-col justify-center gap-2 overflow-hidden rounded-t-md border border-line bg-paper p-3">
          {scene.show ? <Animation show={scene.show} p={p} /> : null}
          {/* These pictures say what they are about by themselves; the others need the written working too. */}
          {scene.show && ['balance', 'numberline', 'angles'].includes(scene.show.type) ? null : lines}
          {scene.points && !scene.show ? <Graph points={scene.points} p={p} /> : null}
        </div>
      ) : null}
      <p className="m-0 min-h-[3.5rem] text-step-0 text-ink" aria-live={sound && spoken ? 'off' : 'polite'}><MathText key={at} text={scene.say} /></p>
      <div className="flex gap-1" aria-hidden="true">
        {scenes.map((_, i) => (
          <span key={i} className="h-1.5 flex-1 overflow-hidden rounded-full bg-line">
            <span className="block h-full bg-accent" style={{ width: `${started ? (i < at ? 100 : i === at ? progress * 100 : 0) : 0}%` }} />
          </span>
        ))}
      </div>
      <p className="m-0 text-step--1 text-ink-soft">{t('video.sceneOf', { n: at + 1, total: scenes.length })} · {t('video.aiWarning')}{spoken ? null : ` ${t('video.noVoice')}`}</p>
      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={toggle}>{playing ? t('video.pause') : t('video.play')}</Button>
        <Button variant="secondary" disabled={at === 0} onClick={() => go(at - 1)}>{t('video.previous')}</Button>
        <Button variant="secondary" disabled={last} onClick={() => go(at + 1)}>{t('video.next')}</Button>
        {spoken ? (
          <label className="ml-auto inline-flex min-h-[44px] items-center gap-2 text-step-0 text-ink">
            <input type="checkbox" checked={sound} onChange={(e) => setSound(e.target.checked)} />
            {t('video.voice')}
          </label>
        ) : null}
      </div>
    </section>
  );
}
