import type { GraphShow, Point } from '@/services/explanationService';
import { clamp, ease, phase, pop, Words } from './draw';

const COLOURS = [
  { stroke: 'stroke-accent', fill: 'fill-accent' },
  { stroke: 'stroke-pen', fill: 'fill-pen' },
  { stroke: 'stroke-positive', fill: 'fill-positive' },
];
const BOX = { left: 50, right: 750, top: 24, bottom: 420 };

/** A round step that gives about six numbers along an axis. */
export const tickStep = (span: number) => {
  const rough = span / 6;
  const power = 10 ** Math.floor(Math.log10(rough));
  return power * ([1, 2, 5, 10].find((m) => m * power >= rough) ?? 10);
};

const ticks = ([from, to]: Point) => {
  const step = tickStep(to - from);
  const out: number[] = [];
  for (let k = Math.ceil(from / step); k * step <= to; k++) if (k !== 0) out.push(Number((k * step).toPrecision(6)));
  return out;
};

export default function GraphScene({ show, p }: { show: GraphShow; p: number }) {
  const [x0, x1] = show.x;
  const [y0, y1] = show.y;
  let sx = (BOX.right - BOX.left) / (x1 - x0);
  let sy = (BOX.bottom - BOX.top) / (y1 - y0);
  if (show.equal) sx = sy = Math.min(sx, sy);
  const left = (800 - sx * (x1 - x0)) / 2;
  const X = (x: number) => left + (x - x0) * sx;
  const Y = (y: number) => BOX.bottom - (y - y0) * sy;
  const line = (points: Point[]) => points.map(([x, y], i) => `${i ? 'L' : 'M'}${X(x).toFixed(1)} ${Y(y).toFixed(1)}`).join('');
  const axisY = Math.max(y0, Math.min(y1, 0));
  const axisX = Math.max(x0, Math.min(x1, 0));
  const drawn = show.drawn ?? 0;
  const fresh = Math.max(1, show.curves.length - drawn);

  return (
    <g>
      {show.shade ? <path d={`${line(show.shade)}Z`} className="fill-accent" opacity={0.22 * phase(p, 0.55, 0.75)} /> : null}
      <path d={`M${X(x0)} ${Y(axisY)}H${X(x1)}M${X(axisX)} ${Y(y0)}V${Y(y1)}`} className="stroke-line-strong" strokeWidth={3} fill="none" />
      {ticks(show.x).map((v) => (
        <g key={`x${v}`}>
          <path d={`M${X(v)} ${Y(axisY) - 5}v10`} className="stroke-line-strong" strokeWidth={2} />
          <Words x={X(v)} y={Y(axisY) + 24} size={17} className="fill-ink-soft">{v}</Words>
        </g>
      ))}
      {ticks(show.y).map((v) => (
        <g key={`y${v}`}>
          <path d={`M${X(axisX) - 5} ${Y(v)}h10`} className="stroke-line-strong" strokeWidth={2} />
          <Words x={X(axisX) - 10} y={Y(v) + 6} size={17} anchor="end" className="fill-ink-soft">{v}</Words>
        </g>
      ))}
      {(show.asymptotes ?? []).map((a, i) => (
        <g key={a.label} opacity={a.old ? 1 : phase(p, 0.05, 0.2)}>
          <path d={line([a.from, a.to])} className="stroke-ink-soft" strokeWidth={3} strokeDasharray="10 9" fill="none" />
        </g>
      ))}
      {show.curves.map((curve, i) => {
        // New curves are drawn one after another; each path of a curve with a gap follows in turn.
        const done = i < drawn ? 1 : phase(p, 0.15 + ((i - drawn) / fresh) * 0.6, 0.15 + ((i - drawn + 1) / fresh) * 0.6);
        const total = curve.paths.reduce((n, path) => n + path.length, 0);
        return (
          <g key={curve.label} data-curve={curve.label}>
            {curve.paths.map((path, k) => {
              const before = curve.paths.slice(0, k).reduce((n, q) => n + q.length, 0);
              const part = clamp((done * total - before) / path.length);
              return part > 0 ? <path key={k} d={line(path)} fill="none" className={COLOURS[i % 3].stroke} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - part} /> : null;
            })}
            <Words x={14} y={34 + i * 28} size={21} anchor="start" className={COLOURS[i % 3].fill} opacity={clamp(done * 3)}>{curve.label}</Words>
          </g>
        );
      })}
      {/* Names last, so a curve never runs through them. */}
      {(show.asymptotes ?? []).map((a, i) => {
        const upright = a.from[0] === a.to[0];
        return <Words key={a.label} x={X(a.to[0]) + (upright ? 12 : -6)} y={Y(a.to[1]) + (upright ? 18 + i * 4 : -12)} size={19} anchor={upright ? 'start' : 'end'} opacity={a.old ? 1 : phase(p, 0.05, 0.2)} className="fill-ink-soft" halo>{a.label}</Words>;
      })}
      {show.marks.map((m, i) => {
        const shown = m.old ? 1 : phase(p, 0.7 + i * 0.05, 0.8 + i * 0.05);
        return shown > 0 ? (
          <g key={m.label} transform={`translate(${X(m.x)} ${Y(m.y)})`}>
            <circle r={8 * pop(ease(shown))} className="fill-ink" />
            <Words x={12} y={-12} size={21} anchor="start" opacity={shown} halo>{m.label}</Words>
          </g>
        ) : null;
      })}
      {show.note ? <Words x={786} y={440} size={17} anchor="end" className="fill-ink-soft">{show.note}</Words> : null}
    </g>
  );
}
