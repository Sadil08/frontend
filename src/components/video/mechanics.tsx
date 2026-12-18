/**
 * Forces, circular motion, projectiles and collisions. Positions come from the angles and speeds the server
 * checked; nothing here is free drawing.
 */
import type { MechanicsShow, Point } from '@/services/explanationService';
import { Arrow, clamp, ease, mix, phase, Words } from './draw';

type Of<T> = Extract<MechanicsShow, { type: T }>;
const rad = (deg: number) => (deg * Math.PI) / 180;

function Particle({ x, y, r = 16, label }: { x: number; y: number; r?: number; label?: string }) {
  return (
    <g>
      <circle cx={x} cy={y} r={r} className="fill-toy" />
      {label ? <Words x={x} y={y - r - 10} size={22}>{label}</Words> : null}
    </g>
  );
}

/** Short strokes on the far side of a fixed surface. */
function Hatching({ x, y, width, up }: { x: number; y: number; width: number; up?: boolean }) {
  return (
    <path d={Array.from({ length: Math.floor(width / 26) }, (_, i) => `M${x + i * 26 + 8} ${y}l${up ? 12 : -12} ${up ? -14 : 14}`).join('')} className="stroke-line-strong" strokeWidth={2} fill="none" />
  );
}

function Forces({ show, p }: { show: Of<'forces'>; p: number }) {
  const slope = show.support === 'incline' ? (show.angle ?? 30) : 0;
  let [x, y] = [400, 240];
  let support = null;
  if (show.support === 'floor') {
    [x, y] = [400, 300];
    support = (
      <g>
        <path d="M150 318H650" className="stroke-line-strong" strokeWidth={5} />
        <Hatching x={160} y={320} width={480} />
      </g>
    );
  } else if (show.support === 'incline') {
    const rise = Math.min(260, 520 * Math.tan(rad(slope)));
    const run = rise / Math.tan(rad(slope));
    const left = 400 - run / 2;
    const [px, py] = [left + run / 2, 390 - rise / 2];
    [x, y] = [px - 18 * Math.sin(rad(slope)), py - 18 * Math.cos(rad(slope))];
    support = (
      <g>
        <path d={`M${left} 390H${left + run}L${left + run} ${390 - rise}Z`} fill="none" className="stroke-line-strong" strokeWidth={5} strokeLinejoin="round" />
        <Words x={left + 62} y={382} size={22}>{`${slope}°`}</Words>
      </g>
    );
  } else if (show.support === 'string') {
    const dir = show.string ?? 90;
    const up = 190;
    const across = up / Math.tan(rad(dir));
    const length = Math.hypot(up, across);
    const fit = Math.min(1, 300 / Math.abs(across || 1));
    [x, y] = [400 - (across * fit) / 2, 270];
    support = (
      <g>
        <path d="M150 80H650" className="stroke-line-strong" strokeWidth={5} />
        <Hatching x={160} y={78} width={480} up />
        <path d={`M${x} ${y}L${x + length * fit * Math.cos(rad(dir))} ${y - length * fit * Math.sin(rad(dir))}`} className="stroke-ink" strokeWidth={4} />
      </g>
    );
  }
  return (
    <g>
      {support}
      {show.forces.map((f, i) => {
        const at = 0.1 + (i / show.forces.length) * 0.6;
        return <Arrow key={`${f.label}${f.dir}`} x={x} y={y} dir={f.dir} length={135} label={f.label} grow={ease(phase(p, at, at + 0.15))} />;
      })}
      <Particle x={x} y={y} />
    </g>
  );
}

function Circle({ show, p }: { show: Of<'circle'>; p: number }) {
  const [tension, weight] = show.forces;
  if (show.plane === 'horizontal') {
    const angle = rad(show.angle ?? 35);
    const length = 300;
    const [cx, cy, r] = [400, 60 + length * Math.cos(angle), length * Math.sin(angle)];
    const turn = p * Math.PI * 4;
    const [x, y] = [cx + r * Math.cos(turn), cy + r * 0.28 * Math.sin(turn)];
    const toTop = (Math.atan2(y - 60, cx - x) * 180) / Math.PI;
    return (
      <g>
        <ellipse cx={cx} cy={cy} rx={r} ry={r * 0.28} fill="none" className="stroke-line-strong" strokeWidth={3} strokeDasharray="9 9" />
        <path d={`M${cx} 60V${cy}`} className="stroke-line-strong" strokeWidth={3} strokeDasharray="6 8" />
        <path d={`M${cx} 60L${x} ${y}`} className="stroke-ink" strokeWidth={4} />
        <circle cx={cx} cy={60} r={7} className="fill-ink" />
        <Words x={cx - 16} y={48} size={22}>{show.centre}</Words>
        <Words x={cx + (r > 80 ? 22 : 34)} y={125} size={22}>{`${show.angle}°`}</Words>
        {tension ? <Arrow x={x} y={y} dir={toTop} length={90} label={tension} grow={phase(p, 0.1, 0.2)} /> : null}
        {weight ? <Arrow x={x} y={y} dir={270} length={80} label={weight} grow={phase(p, 0.2, 0.3)} stroke="stroke-pen" fill="fill-pen" /> : null}
        <Particle x={x} y={y} />
      </g>
    );
  }
  const [from, to] = [show.from ?? 0, show.to ?? 90];
  const [cx, cy, r] = [400, 232, 160];
  const at = (deg: number): Point => [cx + r * Math.sin(rad(deg)), cy + r * Math.cos(rad(deg))];
  const now = mix(from, to, ease(phase(p, 0.1, 0.8)));
  const [x, y] = at(now);
  const slack = show.slack && p > 0.82;
  const trail = Array.from({ length: 41 }, (_, i) => at(mix(from, now, i / 40)));
  const toCentre = (Math.atan2(y - cy, cx - x) * 180) / Math.PI;
  return (
    <g>
      <circle cx={cx} cy={cy} r={r} fill="none" className="stroke-line-strong" strokeWidth={3} strokeDasharray="9 9" />
      <path d={`M${cx} ${cy}V${cy + r}`} className="stroke-line-strong" strokeWidth={2} strokeDasharray="5 7" />
      <path d={trail.map(([a, b], i) => `${i ? 'L' : 'M'}${a} ${b}`).join('')} fill="none" className="stroke-accent" strokeWidth={5} strokeLinecap="round" />
      <path d={`M${cx} ${cy}L${x} ${y}`} className="stroke-ink" strokeWidth={4} strokeDasharray={slack ? '8 8' : undefined} />
      <circle cx={cx} cy={cy} r={7} className="fill-ink" />
      <Words x={cx - 20} y={cy - 8} size={22}>{show.centre}</Words>
      {tension && !slack ? <Arrow x={x} y={y} dir={toCentre} length={80} label={tension} /> : null}
      {weight ? <Arrow x={x} y={y} dir={270} length={70} label={weight} stroke="stroke-pen" fill="fill-pen" /> : null}
      <Particle x={x} y={y} />
      {slack ? <Words x={cx} y={428} size={26} className="fill-pen" opacity={phase(p, 0.82, 0.9)}>{`${tension ?? 'T'} = 0`}</Words> : null}
    </g>
  );
}

function Projectile({ show, p }: { show: Of<'projectile'>; p: number }) {
  const all = show.particles.flatMap((q) => q.path);
  const [xs, ys] = [all.map((q) => q[0]), all.map((q) => q[1])];
  const [x0, x1] = [Math.min(0, ...xs), Math.max(1, ...xs)];
  const [y0, y1] = [Math.min(0, ...ys), Math.max(1, ...ys)];
  const s = Math.min(660 / (x1 - x0), 320 / (y1 - y0));
  const X = (x: number) => 400 + (x - (x0 + x1) / 2) * s;
  const Y = (y: number) => 230 - (y - (y0 + y1) / 2) * s;
  const steps = show.particles[0].path.length - 1;
  const clock = phase(p, 0.08, 0.82);
  const i = Math.round(clock * steps);
  return (
    <g>
      <path d={`M30 ${Y(0)}H770`} className="stroke-line-strong" strokeWidth={3} strokeDasharray="9 9" />
      <circle cx={X(0)} cy={Y(0)} r={7} className="fill-ink" />
      <Words x={X(0) - 18} y={Y(0) - 8} size={22}>O</Words>
      {show.particles.map((q, k) => {
        const [x, y] = q.path[i];
        const colour = k ? ['stroke-pen', 'fill-pen'] : ['stroke-accent', 'fill-accent'];
        return (
          <g key={k}>
            <path d={q.path.slice(0, i + 1).map(([a, b], n) => `${n ? 'L' : 'M'}${X(a)} ${Y(b)}`).join('')} fill="none" className={colour[0]} strokeWidth={5} strokeLinecap="round" />
            <circle cx={X(x)} cy={Y(y)} r={14} className={colour[1]} />
            <Words x={X(x) + (k ? 38 : -38)} y={Y(y) - 16} size={22} className={colour[1]} halo>{q.label}</Words>
          </g>
        );
      })}
      <Words x={786} y={34} size={22} anchor="end" className="fill-ink-soft">{`t = ${(clock * show.time).toFixed(1)} s`}</Words>
      {show.meet && clock >= 1 ? (
        <g opacity={phase(p, 0.82, 0.9)}>
          <circle cx={X(show.meet.x)} cy={Y(show.meet.y)} r={26} fill="none" className="stroke-ink" strokeWidth={4} />
          <Words x={X(show.meet.x)} y={Y(show.meet.y) + 56} size={24}>{`(${Math.round(show.meet.x * 10) / 10}, ${Math.round(show.meet.y * 10) / 10})`}</Words>
        </g>
      ) : null}
    </g>
  );
}

function Collision({ show, p }: { show: Of<'collision'>; p: number }) {
  const before = show.stage === 'before';
  // The spheres stop a little short of touching, so the arrows between them can still be read.
  const gap = before ? mix(250, 115, ease(phase(p, 0.2, 0.85))) : mix(100, 230, ease(phase(p, 0.2, 0.85)));
  return (
    <g>
      <path d="M40 240H760" className="stroke-line-strong" strokeWidth={3} strokeDasharray="12 9" />
      {show.spheres.map((s, i) => {
        const x = 400 + (i ? gap : -gap);
        const [cos, sin] = [Math.cos(rad(s.angle)), -Math.sin(rad(s.angle))];
        const oblique = s.v && Math.abs(s.angle) > 3 && Math.abs(s.angle) < 177;
        return (
          <g key={i}>
            {s.v ? <Arrow x={x + 46 * cos} y={240 + 46 * sin} dir={s.angle} length={110} label={s.v} grow={ease(phase(p, 0.05, 0.25))} /> : null}
            {oblique ? (
              <g>
                {/* The angle to the line of centres, measured from whichever side of it is nearer. */}
                <path d={`M${x + (cos < 0 ? -86 : 86)} 240A86 86 0 0 ${(cos < 0) === (sin < 0) ? 1 : 0} ${x + 86 * cos} ${240 + 86 * sin}`} fill="none" className="stroke-ink-soft" strokeWidth={2} />
                <Words x={x + (cos < 0 ? -112 : 112)} y={sin < 0 ? 228 : 266} size={20} className="fill-ink-soft" halo>{`${Math.round(Math.min(Math.abs(s.angle), 180 - Math.abs(s.angle)))}°`}</Words>
              </g>
            ) : null}
            <circle cx={x} cy={240} r={44} className="fill-toy" />
            <Words x={x} y={250} size={30} className="fill-toy-ink">{s.label}</Words>
            <Words x={x} y={322} size={24}>{s.mass}</Words>
            {s.v ? null : <Words x={x} y={176} size={22} className="fill-ink-soft" opacity={clamp(p * 4)}>v = 0</Words>}
          </g>
        );
      })}
    </g>
  );
}

export default function MechanicsScene({ show, p: now }: { show: MechanicsShow; p: number }) {
  const p = show.settled ? 1 : now;
  return show.type === 'forces' ? <Forces show={show} p={p} />
    : show.type === 'circle' ? <Circle show={show} p={p} />
    : show.type === 'projectile' ? <Projectile show={show} p={p} />
    : <Collision show={show} p={p} />;
}
