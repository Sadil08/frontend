'use client';

import { useState, type ReactNode } from 'react';
import HeroStage from './HeroStage';
import { MARKED_EXAMPLE, exampleTotals, type ExampleMark } from '@/content/markedExample';
import { Chip } from '@/ui/v2/Chip';
import { Circle } from '@/ui/v2/pen/Circle';
import { MarginNote } from '@/ui/v2/pen/MarginNote';
import { MarkCode } from '@/ui/v2/pen/MarkCode';
import { MarkGlyph } from '@/ui/v2/pen/MarkGlyph';
import { Sheet } from '@/ui/v2/Sheet';
import { codeMeaning } from '@/ui/v2/pen/glyphs';

/** The hero copy of the card gets the 3D stage; the full version lower down stays flat. */
function Stage({ lifted, children }: { lifted: boolean; children: ReactNode }) {
  return lifted ? <HeroStage chips>{children}</HeroStage> : <>{children}</>;
}

/**
 * The marked example: the product's own pen layer on a static, labelled example (content/markedExample.ts).
 * Tap a mark to read why it was given or lost. `compact` is the hero; the full version adds the "what we read" step
 * and the scheme lines beside it. Nothing here is a real student or a measured result.
 */
export default function MarkedExample({ compact = false }: { compact?: boolean }) {
  const [open, setOpen] = useState<{ mark: ExampleMark; id: string } | null>(null);
  const totals = exampleTotals();
  const ex = MARKED_EXAMPLE;

  return (
    <figure className="m-0 flex flex-col gap-3" aria-label={`${ex.label}: a marked answer`} data-testid={compact ? 'example-compact' : 'example-full'}>
      <Stage lifted={compact}>
        <div className="rounded-t-lg border border-line-strong bg-paper p-4 shadow-t-1 sm:p-5">
          <div className="flex flex-wrap items-center gap-2">
            <Chip tone="neutral" icon={false}>{ex.label}</Chip>
            <span className="text-step--1 text-ink-soft">Tap a mark to see why</span>
          </div>
          <p className="mt-3 font-serif text-step-0 text-ink">{ex.question}</p>

          <ol className="mt-3 list-none space-y-1 p-0" aria-label="Student working with marks">
            {ex.lines.map((l) => (
              <li key={l.id} className="flex flex-wrap items-center gap-x-3 gap-y-0 border-t border-line py-1">
                <span className="min-w-0 break-words font-serif text-step-1 text-student">
                  {l.circle ? (
                    <>
                      {l.circle.before}
                      <Circle label="working that causes the lost mark" seed={l.id}>{l.circle.circled}</Circle>
                      {l.circle.after}
                    </>
                  ) : (
                    l.text
                  )}
                </span>
                <span className="flex flex-wrap items-center">
                  {l.marks.map((m, i) => (
                    <MarkCode
                      key={`${l.id}-${i}`}
                      code={m.code}
                      state={m.state}
                      reason={m.schemeLine}
                      seed={`${l.id}-${i}`}
                      draw
                      onActivate={() => setOpen({ mark: m, id: `${l.id}-${i}` })}
                    />
                  ))}
                </span>
              </li>
            ))}
          </ol>

          <MarginNote className="mt-3" seed="example">{ex.marginNote}</MarginNote>

          <p className="mt-4 flex items-baseline gap-2 border-t border-line pt-3">
            <span className="font-serif text-step-4 font-bold text-ink" data-testid="example-score">
              {totals.awarded}<span aria-hidden="true"> / </span><span className="v2-sr-only"> out of </span>{totals.available}
            </span>
            <span className="text-step-0 text-ink-soft">marks in this example</span>
          </p>
        </div>
      </Stage>

      {compact ? null : (
        <div className="grid gap-3 md:grid-cols-2">
          <section aria-labelledby="ex-read" className="rounded-t-lg border border-line bg-surface-raised p-4">
            <h3 id="ex-read" className="font-serif text-step-1 font-semibold text-ink">{ex.read.heading}</h3>
            <p className="mt-2 text-step--1 text-ink-soft">Before anything is marked, you see what we read. Doubtful parts come first.</p>
            <p className="mt-3 flex flex-wrap items-center gap-2 rounded-t-md bg-surface-sunken p-3 font-mono text-step-0 text-ink">
              <span>{ex.read.text}</span>
              <MarkGlyph kind="wave" size={22} seed="read" />
              <Chip tone="review">Needs review</Chip>
            </p>
            <p className="mt-2 text-step-0 text-ink">{ex.read.doubt}</p>
          </section>
          <section aria-labelledby="ex-fix" className="rounded-t-lg border border-line bg-surface-raised p-4">
            <h3 id="ex-fix" className="font-serif text-step-1 font-semibold text-ink">Where the mark went, and the fix</h3>
            <ul className="mt-2 list-none space-y-2 p-0 text-step-0 text-ink">
              {ex.lines.flatMap((l) => l.marks.map((m, i) => ({ l, m, i }))).map(({ l, m, i }) => (
                <li key={`${l.id}-${i}`} className="flex flex-wrap items-baseline gap-2">
                  <Chip tone={m.state === 'awarded' ? 'positive' : 'pen'}>
                    <span className="v2-sr-only">{m.state === 'awarded' ? 'Awarded: ' : 'Lost: '}</span>
                    {m.code}
                  </Chip>
                  <span className="min-w-0">{m.schemeLine}</span>
                </li>
              ))}
            </ul>
            <p className="mt-3 rounded-t-md border border-pen bg-pen-soft p-3 text-step-0 text-pen">
              <span className="font-semibold">Fix: </span>
              <span className="font-serif">{ex.fix}</span>
            </p>
          </section>
        </div>
      )}

      <figcaption className="text-step--1 text-ink-soft">{ex.note}</figcaption>

      <Sheet open={!!open} onClose={() => setOpen(null)} title={open ? `${open.mark.code} ${open.mark.state === 'awarded' ? 'awarded' : 'lost'}: ${codeMeaning(open.mark.code)}` : 'Mark'}>
        {open ? (
          <div className="flex flex-col gap-3">
            <p className="text-step--1 font-semibold text-ink-soft">Scheme line</p>
            <p className="font-serif text-step-1 text-ink">{open.mark.schemeLine}</p>
            <p className="text-step-0 text-ink">{open.mark.why}</p>
            <p className="text-step--1 text-ink-soft">This is part of the example above, not a real student&rsquo;s paper.</p>
          </div>
        ) : null}
      </Sheet>
    </figure>
  );
}
