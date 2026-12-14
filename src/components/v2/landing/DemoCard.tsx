'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { DEMOS } from '@/content/marketing';
import { Button } from '@/ui/v2/Button';
import { Chip } from '@/ui/v2/Chip';
import { cx } from '@/ui/v2/cx';
import { NotesScene, PaperScene } from './DemoScenes';
import HeroStage from './HeroStage';
import './demos.css';

export type DemoId = (typeof DEMOS)[number]['id'];
const STEP_MS = 1300;
const HOLD_MS = 4500;
const SCENES = { paper: PaperScene, notes: NotesScene };

const reducedMotion = () =>
  document.documentElement.getAttribute('data-motion') === 'reduce' || Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

/**
 * One looping walkthrough on a 3D paper stack. It plays only while on screen, can be paused or stepped through,
 * and with reduced motion it shows the finished picture and never moves on its own.
 * On its own feature page it is `wide`; on the home page it is one of three and links to that page.
 */
interface Props {
  id: DemoId;
  /** Two halves side by side. */
  wide?: boolean;
  /** Show the link to the feature page (not on that page itself). */
  linked?: boolean;
}

export default function DemoCard(props: Props) {
  return props.id === 'video' ? <VideoCard {...props} /> : <SteppedCard {...props} id={props.id} />;
}

function Head({ id, soon, title }: { id: string; soon: boolean; title: string }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-2">
      <h3 id={id} className="min-w-0 flex-1 basis-48 font-serif text-step-2 font-semibold text-ink">{title}</h3>
      <Chip tone={soon ? 'caution' : 'positive'} icon={false}>{soon ? 'Coming soon' : 'Available now'}</Chip>
    </div>
  );
}

function More({ href, title }: { href: string; title: string }) {
  return (
    <Link href={href} className="v2-focus inline-flex min-h-[44px] items-center rounded-t-md font-semibold text-accent underline underline-offset-2">
      How it works<span className="v2-sr-only">: {title}</span>
    </Link>
  );
}

/** The video idea as a real video. It is a silent concept preview, starts muted on screen, and has its words underneath. */
function VideoCard({ linked }: Props) {
  const demo = DEMOS.find((d) => d.id === 'video')!;
  const video = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const el = video.current;
    if (!el || reducedMotion() || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([e]) => (e.isIntersecting ? void el.play()?.catch(() => {}) : el.pause()), { threshold: 0.4 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <article aria-labelledby="demo-video" className="flex h-full min-w-0 flex-col gap-3">
      <Head id="demo-video" soon={demo.soon} title={demo.title} />
      <div className="demo-screen overflow-hidden rounded-t-lg border border-line-strong">
        <video ref={video} className="block aspect-video h-auto w-full" src="/videos/ai-explanation-preview.mp4" poster="/videos/ai-explanation-preview.jpg" controls muted loop playsInline preload="none" aria-label="Concept preview of an AI video explanation" />
      </div>
      <p className="m-0 text-step--1 text-ink-soft">A concept preview we made to show the idea. No sound yet; the planned videos will have a voice.</p>
      <details className="text-step-0 text-ink">
        <summary className="v2-focus inline-flex min-h-[44px] cursor-pointer items-center rounded-t-md font-semibold">Read what it shows</summary>
        <ol className="list-decimal pl-5">
          {demo.captions.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ol>
      </details>
      {linked ? <More href={demo.href} title={demo.title} /> : null}
    </article>
  );
}

function SteppedCard({ id, wide, linked }: Props & { id: Exclude<DemoId, 'video'> }) {
  const demo = DEMOS.find((d) => d.id === id)!;
  const last = demo.captions.length - 1;
  const Scene = SCENES[id];
  const [step, setStep] = useState(0);
  const [paused, setPaused] = useState(false);
  const [seen, setSeen] = useState(false);
  const [still, setStill] = useState(false);
  const box = useRef<HTMLElement>(null);
  const playing = seen && !paused && !still;
  const titleId = `demo-${id}`;

  useEffect(() => {
    if (reducedMotion()) {
      setStill(true);
      setStep(last);
    }
    if (!box.current || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { threshold: 0.2 });
    io.observe(box.current);
    return () => io.disconnect();
  }, [last]);

  useEffect(() => {
    if (!playing) return;
    // Hold the finished picture long enough to read before starting again.
    const t = setTimeout(() => setStep((s) => (s >= last ? 0 : s + 1)), step >= last ? HOLD_MS : STEP_MS);
    return () => clearTimeout(t);
  }, [playing, step, last]);

  return (
    <article ref={box} aria-labelledby={titleId} className={cx('flex h-full min-w-0 flex-col gap-3', !wide && 'demo-compact', !playing && 'demo-paused')}>
      <Head id={titleId} soon={demo.soon} title={demo.title} />
      <div className="demo-stage flex-1">
        <HeroStage>
          <div className="rounded-t-lg border border-line-strong bg-surface-sunken p-3">
            <Scene step={step} wide={wide} />
          </div>
        </HeroStage>
      </div>
      <span className="block h-1.5 overflow-hidden rounded-t-pill bg-surface-sunken" aria-hidden="true">
        <span className="demo-progress block h-full rounded-t-pill bg-accent" style={{ width: `${((step + 1) / (last + 1)) * 100}%` }} />
      </span>
      <p className="m-0 min-h-[4.75rem] text-step-0 text-ink">
        <span className="font-semibold">Step {step + 1} of {last + 1}.</span> {demo.captions[step]}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="secondary" onClick={() => { setPaused(true); setStep(step >= last ? 0 : step + 1); }}>Next step</Button>
        {still ? null : <Button variant="secondary" onClick={() => setPaused((p) => !p)}>{paused ? 'Play' : 'Pause'}</Button>}
        {linked ? <More href={demo.href} title={demo.title} /> : null}
      </div>
    </article>
  );
}
