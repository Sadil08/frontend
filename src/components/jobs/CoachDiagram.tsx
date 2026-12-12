import { CoachDiagram as Diagram } from '@/types/marking';
import { graphPoints, polylineFor } from './helpers';

/** Renders known coach diagram types. 'graph': a polyline through spec.points. Anything else: a text fallback. */
export default function CoachDiagramView({ diagram, label }: { diagram: Diagram; label: string }) {
  const pts = diagram.type === 'graph' ? graphPoints(diagram.spec) : null;
  if (pts) {
    const w = 320, h = 180;
    return (
      <figure className="rounded-t-md border border-line bg-surface-sunken p-t-xs">
        <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label={`Graph for question ${label}, ${pts.length} points`} className="w-full max-w-md">
          <line x1="12" y1={h - 12} x2={w - 12} y2={h - 12} stroke="currentColor" strokeWidth="1" className="text-line-strong" />
          <line x1="12" y1="12" x2="12" y2={h - 12} stroke="currentColor" strokeWidth="1" className="text-line-strong" />
          <polyline points={polylineFor(pts, w, h)} fill="none" stroke="currentColor" strokeWidth="2" className="text-accent" />
        </svg>
        <figcaption className="text-step--1 text-ink-soft">Sketch for question {label}</figcaption>
      </figure>
    );
  }
  return (
    <p className="rounded-t-md border border-line bg-surface-sunken p-t-xs text-step--1 text-ink-soft" data-testid="diagram-fallback">
      A diagram ({diagram.type}) for question {label} goes here. We cannot draw this kind yet.
    </p>
  );
}
