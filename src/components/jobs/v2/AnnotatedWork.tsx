'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { MarkCode, MarkGlyph } from '@/ui/v2';
import { boxCentreY, stackCentres } from './annotateLayout';
import type { PlacedMark } from './resultModel';

const MARK_GAP = 46; // a 44px button plus a little air

/** One mark as a tappable control in the margin: its handwritten code when it has one, otherwise a plain tick or cross. */
export function MarginMark({ m, label, seed, draw, pressed, onSelect }: { m: PlacedMark; label: string; seed: string; draw: boolean; pressed: boolean; onSelect: () => void }) {
  if (m.code) {
    return <MarkCode code={m.code} state={m.state} reason={m.text} seed={seed} draw={draw} pressed={pressed} onActivate={onSelect} />;
  }
  return (
    <button type="button" className="v2-focus inline-flex h-11 w-11 items-center justify-center" aria-pressed={pressed} aria-label={`${label}. Open explanation`} onClick={onSelect}>
      <MarkGlyph kind={m.state === 'awarded' ? 'tick' : 'cross'} seed={seed} size={26} draw={draw} />
    </button>
  );
}

/**
 * The student's own work (a photo or the pen page) with the examiner's marks beside the line each one is about.
 * Boxes come from the reader on a 0 to 1000 scale, so everything is positioned in percentages and follows the image
 * at any width. Marks that share a line sit side by side; marks on nearby lines are pushed apart so each stays tappable.
 */
export default function AnnotatedWork({
  images,
  marks,
  label,
  selected,
  draw,
  onSelect,
}: {
  images: string[];
  marks: PlacedMark[];
  label: string;
  selected: boolean;
  draw: boolean;
  onSelect: () => void;
}) {
  return (
    <div className="flex flex-col gap-3" data-testid="annotated-work">
      {images.map((src, i) => (
        <Page key={src + i} src={src} alt={`Your handwritten answer to question ${label}${images.length > 1 ? `, page ${i + 1}` : ''}`} marks={marks.filter((m) => (m.image ?? 0) === i && m.box)} selected={selected} draw={draw} onSelect={onSelect} />
      ))}
    </div>
  );
}

function Page({ src, alt, marks, selected, draw, onSelect }: { src: string; alt: string; marks: PlacedMark[]; selected: boolean; draw: boolean; onSelect: () => void }) {
  const img = useRef<HTMLImageElement>(null);
  const [h, setH] = useState(0);

  useLayoutEffect(() => {
    const el = img.current;
    if (!el) return;
    const measure = () => setH(el.clientHeight);
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [src]);
  useEffect(() => {
    // the image may finish loading after the first measure
    const el = img.current;
    if (el && el.complete) setH(el.clientHeight);
  }, [src]);

  // group the marks by line, so two marks about one line sit in one row
  const rows = new Map<number, PlacedMark[]>();
  for (const m of marks) {
    const key = Math.round(boxCentreY(m.box!) * 1000);
    rows.set(key, [...(rows.get(key) ?? []), m]);
  }
  const keys = [...rows.keys()].sort((a, b) => a - b);
  const wanted = keys.map((k) => (k / 1000) * h);
  const placed = h > 0 ? stackCentres(wanted, MARK_GAP, h) : wanted;

  return (
    <div className="relative mr-28 max-w-full" data-testid="annotated-page">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img ref={img} src={src} alt={alt} className="block w-full rounded-t-sm border border-line" onLoad={() => img.current && setH(img.current.clientHeight)} />
      {selected
        ? marks.map((m) => (
            <span
              key={`box-${m.reason}`}
              aria-hidden="true"
              className="pointer-events-none absolute rounded-sm border-b-2 border-review bg-review-soft opacity-60"
              style={{ top: `${m.box![0] / 10}%`, left: `${m.box![1] / 10}%`, height: `${(m.box![2] - m.box![0]) / 10}%`, width: `${(m.box![3] - m.box![1]) / 10}%` }}
            />
          ))
        : null}
      {keys.map((k, i) => (
        <div key={k} className="absolute left-full flex -translate-y-1/2 items-center pl-1" style={{ top: h > 0 ? placed[i] : `${k / 10}%` }} data-testid="margin-row">
          {rows.get(k)!.map((m) => (
            <MarginMark key={m.reason} m={m} label={`${m.code ?? 'Mark'} ${m.state === 'awarded' ? 'earned' : 'lost'}`} seed={`${m.reason}-${m.code}`} draw={draw} pressed={selected} onSelect={onSelect} />
          ))}
        </div>
      ))}
    </div>
  );
}
