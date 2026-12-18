'use client';

import { useEffect, useState } from 'react';
import { Chip, MarkBadge } from '@/ui/v2';
import type { JobResult } from '@/types/marking';
import { schemeSourceLabel } from '../helpers';
import { COUNT_UP_MS, countUpValue, markSplit, splitText, type MarkSplit } from './resultModel';

/** Counts up once on first view (never on later visits, never with reduced motion), then rests on the exact value. */
export function useCountUp(target: number, animate: boolean): number {
  const [v, setV] = useState(animate ? 0 : target);
  useEffect(() => {
    if (!animate) {
      setV(target);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const step = (now: number) => {
      const next = countUpValue(now - t0, COUNT_UP_MS, target);
      setV(next);
      if (next < target) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, animate]);
  return v;
}

const show = (n: number) => (Number.isInteger(n) ? String(n) : String(Math.round(n * 10) / 10));

/** The score as a number on paper: serif numerals, percent, what the percent counts, and the Method/Accuracy/Independent split. */
export default function ScoreBlock({ r, animate }: { r: JobResult; animate: boolean }) {
  const none = !r.totalAvailable;
  const awarded = useCountUp(r.totalAwarded, animate && !none);
  const split: MarkSplit | null = markSplit(r);
  return (
    <section aria-labelledby="v2-score-h" className="rounded-t-lg border border-line bg-surface-raised p-4 sm:p-6" data-testid="score-block">
      <h2 id="v2-score-h" className="text-step--1 font-semibold uppercase tracking-wide text-ink-soft">
        Your score
      </h2>
      {none ? (
        <>
          <p className="mt-2 font-serif text-step-3 font-bold" data-testid="score-marks">
            No marks yet
          </p>
          <p className="mt-1 text-ink-soft" data-testid="percent-note">
            No answered question was marked, so there is no score to show.
          </p>
        </>
      ) : (
        <>
          <p className="mt-2 flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <span className="v2s-score-num" data-testid="score-marks" role="img" aria-label={`${show(r.totalAwarded)} out of ${show(r.totalAvailable)} marks`}>
              <span aria-hidden="true">
                {show(awarded)}
                <span className="text-ink-soft"> / {show(r.totalAvailable)}</span>
              </span>
            </span>
            <span className="font-serif text-step-3 text-ink-soft" data-testid="score-percent">
              {Math.round(r.percent)}%
            </span>
          </p>
          <p className="mt-2 text-step--1 text-ink-soft" data-testid="percent-note">
            The percentage only counts the questions you answered and submitted.
          </p>
        </>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span data-testid="scheme-source">
          <Chip tone={r.schemeSource === 'AI' ? 'caution' : 'positive'}>{schemeSourceLabel(r.schemeSource)}</Chip>
        </span>
      </div>
      {split && split.parts.length > 0 ? (
        <div className="mt-3">
          <ul className="v2s-split" aria-label="Where the marks came from">
            {split.parts.map((p) => (
              <li key={p.kind}>
                <MarkBadge state={p.awarded >= p.available ? 'awarded' : 'lost'}>{splitText(p)}</MarkBadge>
              </li>
            ))}
          </ul>
          {split.estimated ? (
            <p className="mt-1 text-step--1 text-ink-soft">Estimated from the order of the scheme lines for some questions.</p>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
