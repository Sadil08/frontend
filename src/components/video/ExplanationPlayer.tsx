'use client';

import { useEffect, useState } from 'react';
import MathText from '@/components/workspace/MathText';
import { useI18n } from '@/i18n';
import type { Explanation, Scene } from '@/services/explanationService';
import { Button } from '@/ui/v2/Button';

/** How long a scene stays when there is no voice to wait for. */
export const sceneMs = (say: string) => Math.max(3000, say.split(/\s+/).length * 380);

/** A line of working often arrives as bare LaTeX, without the $ signs: then the whole line is maths. */
export const asMath = (line: string) => (!line.includes('$') && /\\[a-zA-Z]+|[\^_]|^\s*=/.test(line) ? `$${line}$` : line);

const canSpeak = () => typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';

/** Fits the points into the box; axes are drawn where zero falls inside it. */
function Graph({ points }: { points: [number, number][] }) {
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const X = (x: number) => 10 + ((x - x0) / (x1 - x0 || 1)) * 300;
  const Y = (y: number) => 150 - ((y - y0) / (y1 - y0 || 1)) * 140;
  return (
    <svg viewBox="0 0 320 160" className="mx-auto block h-auto w-full max-w-md text-ink-soft" role="img" aria-label="Graph">
      {y0 <= 0 && y1 >= 0 ? <path d={`M10 ${Y(0)}H310`} stroke="currentColor" fill="none" /> : null}
      {x0 <= 0 && x1 >= 0 ? <path d={`M${X(0)} 8V152`} stroke="currentColor" fill="none" /> : null}
      <path className="text-accent" d={points.map((p, i) => `${i ? 'L' : 'M'}${X(p[0]).toFixed(1)} ${Y(p[1]).toFixed(1)}`).join(' ')} stroke="currentColor" strokeWidth="3" fill="none" />
    </svg>
  );
}

/** Plays a script: each scene is shown, and read out by the browser's own voice if the student wants it. */
export default function ExplanationPlayer({ explanation }: { explanation: Explanation }) {
  const { t } = useI18n();
  const { title, scenes } = explanation.script;
  const [at, setAt] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [voice, setVoice] = useState(true);
  const scene: Scene = scenes[at];
  const last = at >= scenes.length - 1;

  useEffect(() => {
    if (!playing) return;
    let cancelled = false;
    const next = () => {
      if (cancelled) return;
      if (last) setPlaying(false);
      else setAt((n) => n + 1);
    };
    // The timer is also the safety net: some browsers never report that speech ended.
    const speaking = voice && canSpeak();
    const timer = setTimeout(next, speaking ? sceneMs(scene.say) * 2 : sceneMs(scene.say));
    if (speaking) {
      const u = new SpeechSynthesisUtterance(scene.say.replace(/\$/g, ''));
      u.lang = 'en-GB';
      u.onend = next;
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(u);
    }
    return () => {
      cancelled = true;
      clearTimeout(timer);
      if (speaking) window.speechSynthesis.cancel();
    };
  }, [playing, voice, at, last, scene]);

  return (
    <section aria-label={title.replace(/\$/g, '')} className="flex flex-col gap-3 rounded-t-lg border border-line-strong bg-surface-raised p-4">
      <h3 className="m-0 font-serif text-step-2 font-semibold text-ink"><MathText text={title} /></h3>
      {scene.lines.length || scene.points ? (
        <div className="flex min-h-[12rem] flex-col justify-center gap-2 rounded-t-md border border-line bg-paper p-3">
          {scene.lines.map((l, i) => (
            <div key={`${at}-${i}`} className="text-center text-step-1 text-ink">
              <MathText text={asMath(l)} />
            </div>
          ))}
          {scene.points ? <Graph points={scene.points} /> : null}
        </div>
      ) : null}
      <p className="m-0 min-h-[3.5rem] text-step-0 text-ink" aria-live="polite"><MathText key={at} text={scene.say} /></p>
      <p className="m-0 text-step--1 text-ink-soft">{t('video.sceneOf', { n: at + 1, total: scenes.length })} · {t('video.aiWarning')}</p>
      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={() => { if (!playing && last) setAt(0); setPlaying((p) => !p); }}>{playing ? t('video.pause') : t('video.play')}</Button>
        <Button variant="secondary" disabled={at === 0} onClick={() => setAt(at - 1)}>{t('video.previous')}</Button>
        <Button variant="secondary" disabled={last} onClick={() => setAt(at + 1)}>{t('video.next')}</Button>
        <label className="ml-auto inline-flex min-h-[44px] items-center gap-2 text-step-0 text-ink">
          <input type="checkbox" checked={voice} onChange={(e) => setVoice(e.target.checked)} />
          {t('video.voice')}
        </label>
      </div>
    </section>
  );
}
