import type { ReactNode } from 'react';
import { cx } from '@/ui/v2/cx';
import { Chip } from '@/ui/v2/Chip';
import { Icon } from '@/ui/v2/icons';

/**
 * The pictures inside each walkthrough. Every part is always laid out and only revealed from its step on,
 * so the box never changes size while it plays. `wide` puts the two halves side by side on a feature page.
 * The maths: 2 cos x = -1 for 0 to 360 gives x = 120 and 240.
 */
export interface SceneProps {
  step: number;
  wide?: boolean;
}

function Step({ at, step, children, className }: { at: number; step: number; children: ReactNode; className?: string }) {
  return <div className={cx('demo-step', step >= at && 'is-on', className)}>{children}</div>;
}

const CARD = 'demo-pop rounded-t-md border border-line bg-surface-raised p-3';
const PAGE = 'demo-pop rounded-t-md border border-line-strong bg-paper p-3';
const QUESTION = 'Solve 2 cos x = −1 for 0° ≤ x ≤ 360°.';
const HAND = 'demo-hand m-0 text-step-1';
const split = (wide?: boolean) => cx('demo-scene grid gap-3', wide && 'md:grid-cols-2');

function Mark({ ok, children }: { ok: boolean; children: ReactNode }) {
  return (
    <p className="m-0 flex items-center gap-2 text-step-0 text-ink">
      <Icon name={ok ? 'tick' : 'cross'} size={18} strokeWidth={3} className={cx('shrink-0', ok ? 'text-positive' : 'text-pen')} />
      {children}
    </p>
  );
}

export function PaperScene({ step, wide }: SceneProps) {
  return (
    <div className={split(wide)}>
      <div className={PAGE}>
        <p className="m-0 text-step--1 font-semibold text-ink-soft">{QUESTION}</p>
        <Step at={1} step={step}>
          <p className="demo-hand m-0 mt-3 text-step-2">cos x = −1/2</p>
          <p className="demo-hand m-0 mt-2 text-step-2">x = 120°</p>
        </Step>
      </div>
      <div className="demo-scene flex flex-col gap-3">
        <Step at={2} step={step} className={CARD}>
          <p className="m-0 text-step--1 font-semibold text-ink-soft">We read: cos x = −1/2, then x = 120°</p>
          <p className="m-0 mt-1 text-step--1 text-ink-soft">Looks right? You can fix it first.</p>
        </Step>
        <div className={CARD}>
          <Step at={3} step={step}><Mark ok>M1 rearranged correctly</Mark></Step>
          <Step at={4} step={step}><Mark ok>A1 x = 120°</Mark></Step>
          <Step at={5} step={step}><Mark ok={false}>A0 x = 240° is missing</Mark></Step>
        </div>
        <Step at={6} step={step} className={CARD}>
          <p className="m-0 flex justify-between text-step--1 font-semibold text-ink-soft"><span>This question</span><span>2 of 3</span></p>
          <span className="mt-1 block h-3 overflow-hidden rounded-t-pill bg-surface-sunken" aria-hidden="true">
            <span className="demo-bar block h-full w-2/3 rounded-t-pill bg-accent" />
          </span>
        </Step>
        <Step at={7} step={step} className={CARD}>
          <p className="m-0 text-step-0 text-ink"><strong>Practise next:</strong> trigonometric equations with more than one angle.</p>
        </Step>
      </div>
    </div>
  );
}

/** A line of the student's handwriting. */
function Ink({ children, flagged }: { children: ReactNode; flagged?: boolean }) {
  return <p className={cx(HAND, flagged && 'demo-flagged')}>{children}</p>;
}

function Bubble({ at, step, tone, children }: { at: number; step: number; tone: string; children: ReactNode }) {
  return (
    <Step at={at} step={step} className={cx('demo-pop rounded-t-md p-3', tone)}>
      {children}
    </Step>
  );
}

/** One note with two questions worked by hand, and the AI's reading of it beside it. All numbers are examples. */
export function NotesScene({ step, wide }: SceneProps) {
  return (
    <div className={cx('demo-scene grid gap-3', wide && 'md:grid-cols-[1.4fr_1fr]')}>
      <div className={cx(PAGE, 'demo-ruled flex flex-col gap-3')}>
        <p className="demo-hand m-0 text-step-2">Trig equations: my revision</p>
        <div className={cx('grid gap-3', wide && 'sm:grid-cols-2')}>
          <div className="min-w-0">
            <Chip tone="neutral" icon={false}>Paper 1, question 4</Chip>
            <p className="m-0 mt-2 text-step--1 text-ink">{QUESTION}</p>
            <Step at={1} step={step} className="mt-2">
              <Ink>2 cos x = −1</Ink>
              <Ink>cos x = −1/2</Ink>
              <Ink>x = cos⁻¹(−1/2)</Ink>
              <Ink flagged={step >= 5}>x = 120°</Ink>
            </Step>
            <Step at={5} step={step}>
              <p className="m-0 text-step--1 font-semibold text-pen">↑ one answer is missing</p>
            </Step>
            <Step at={7} step={step}>
              <Ink>or x = 360° − 120° = 240°</Ink>
            </Step>
          </div>
          <div className="min-w-0">
            <Chip tone="neutral" icon={false}>Paper 2, question 7</Chip>
            <p className="m-0 mt-2 text-step--1 text-ink">Solve sin 2x = 0.5 for 0° ≤ x ≤ 180°.</p>
            <Step at={2} step={step} className="mt-2">
              <Ink>let u = 2x, so 0° ≤ u ≤ 360°</Ink>
              <Ink>sin u = 0.5</Ink>
              <Ink>u = 30° or 150°</Ink>
              <Ink>x = 15° or 75° ✓</Ink>
            </Step>
          </div>
        </div>
        <Step at={3} step={step} className="flex flex-wrap items-center gap-4">
          <svg viewBox="0 0 120 120" className="h-28 w-28 shrink-0 text-ink" role="img" aria-label="A hand-drawn circle with the left half shaded, where cosine is negative">
            <path d="M60 14 C 20 18, 10 46, 14 64 C 20 98, 48 108, 60 106 Z" className="text-accent" fill="currentColor" opacity="0.18" />
            <path className="demo-draw" pathLength={1} d="M62 13 C 94 14, 108 40, 106 62 C 104 92, 82 108, 58 106 C 28 105, 12 84, 13 58 C 15 30, 36 13, 66 14" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M6 61 L114 59 M60 6 L61 114" stroke="currentColor" strokeWidth="1.5" fill="none" />
            <text x="30" y="42" fontSize="13" fill="currentColor">cos −</text>
            <text x="68" y="42" fontSize="13" fill="currentColor">cos +</text>
          </svg>
          <div className="min-w-0 flex-1 basis-40">
            <Ink>Cos is negative on the left side!</Ink>
            <p className="m-0 mt-2 text-step--1 text-ink-soft">Typed: when I substitute, change the range too.</p>
          </div>
        </Step>
      </div>

      <div className={cx(CARD, 'demo-scene flex flex-col gap-3')}>
        <p className="m-0 font-serif text-step-1 font-semibold text-ink">AI analysis of this note</p>
        <Step at={4} step={step} className="demo-pop rounded-t-md border border-line p-3">
          <Mark ok>Substitution and range in question 7</Mark>
          <Mark ok={false}>Second angle in question 4</Mark>
          <p className="m-0 mt-1 text-step--1 text-ink-soft">Pattern (example): you often stop at the calculator’s first answer.</p>
        </Step>
        <Bubble at={5} step={step} tone="bg-caution-soft">
          <p className="m-0 text-step--1 text-ink">Look at your last line in question 4. The range goes up to 360°.</p>
        </Bubble>
        <Bubble at={6} step={step} tone="bg-accent-soft">
          <p className="m-0 text-step--1 text-ink">Where else is cosine negative?</p>
          <p className="demo-hand m-0 mt-1 text-step-0">“Third quadrant too, so 240°”</p>
        </Bubble>
        <Bubble at={7} step={step} tone="bg-positive-soft">
          <p className="m-0 text-step--1 text-ink">Yes. You found it yourself, and your note now shows it.</p>
        </Bubble>
        <Step at={8} step={step} className="demo-pop rounded-t-md border border-line p-3">
          <p className="m-0 text-step--1 text-ink"><strong>Practise:</strong> solve 2 sin x = −1 for 0° ≤ x ≤ 360°.</p>
          <p className="demo-hand m-0 mt-1 text-step-0">x = 210°, 330°</p>
          <Mark ok>Both right</Mark>
          <p className="m-0 mt-1 text-step--1 text-ink-soft">Used 0.4 credits (example)</p>
        </Step>
      </div>
    </div>
  );
}
