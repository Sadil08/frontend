'use client';

/**
 * The ready-made animations. Each is a pure drawing of a moment, {@code p} going from 0 (scene starts) to 1
 * (scene over), so it stays in step with the voice and can be paused or scrubbed. The numbers come checked from
 * the server. Colours are tokens only.
 */
import type { ReactNode } from 'react';
import { useI18n } from '@/i18n';
import type { Show } from '@/services/explanationService';

type Balance = Extract<Show, { type: 'balance' }>;

const clamp = (v: number) => Math.max(0, Math.min(1, v));
/** 0 before {@code from}, 1 after {@code to}. */
export const phase = (p: number, from: number, to: number) => clamp((p - from) / (to - from));
const ease = (v: number) => (v < 0.5 ? 4 * v ** 3 : 1 - (-2 * v + 2) ** 3 / 2);
const pop = (v: number) => 1 + 2.7 * (v - 1) ** 3 + 1.7 * (v - 1) ** 2;
const mix = (a: number, b: number, v: number) => a + (b - a) * v;
const times = (n: number) => Array.from({ length: n }, (_, i) => i);
/** Position of the i-th counter in a block of rows, {@code per} to a row, built upwards from 0,0. */
const slot = (i: number, per: number) => [((i % per) - (per - 1) / 2) * 30, -Math.floor(i / per) * 30] as const;

function Words({ x, y, size = 26, className = 'fill-ink', hand, opacity, children }: { x: number; y: number; size?: number; className?: string; hand?: boolean; opacity?: number; children: ReactNode }) {
  return (
    <text x={x} y={y} fontSize={size} textAnchor="middle" fontWeight={700} opacity={opacity} className={`${className} font-sans`} style={hand ? { fontFamily: 'var(--font-hand)' } : undefined}>
      {children}
    </text>
  );
}

/** A mystery box with a face; x,y is the middle of its bottom edge. */
function Box({ x, y, s = 1, label, smile }: { x: number; y: number; s?: number; label: string; smile?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x={-30} y={-60} width={60} height={60} rx={11} className="fill-toy" />
      {[-12, 12].map((dx) => (
        <g key={dx}>
          <circle cx={dx} cy={-42} r={6} className="fill-toy-face" />
          <circle cx={dx} cy={-41} r={2.8} className="fill-toy-ink" />
        </g>
      ))}
      {smile ? <path d="M-8 -31q8 6 16 0" className="stroke-toy-ink" strokeWidth={3} fill="none" strokeLinecap="round" /> : null}
      <Words x={0} y={-6} size={24} className="fill-toy-ink">{label}</Words>
    </g>
  );
}

function Unit({ x, y, s = 1, opacity }: { x: number; y: number; s?: number; opacity?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} opacity={opacity}>
      <rect x={-13} y={-26} width={26} height={26} rx={5} className="fill-accent" />
      <Words x={0} y={-8} size={14} className="fill-accent-on">1</Words>
    </g>
  );
}

function Scale({ tilt, left, right }: { tilt: number; left: ReactNode; right: ReactNode }) {
  const a = (tilt * Math.PI) / 180;
  const end = (d: number) => [400 + d * 220 * Math.cos(a), 180 + d * 220 * Math.sin(a)];
  const [x1, y1] = end(-1);
  const [x2, y2] = end(1);
  const pan = (d: number, inner: ReactNode) => {
    const [x, y] = end(d);
    return (
      <g>
        <path d={`M${x} ${y}l-110 150M${x} ${y}l110 150`} className="stroke-line-strong" strokeWidth={3} fill="none" />
        <rect x={x - 125} y={y + 150} width={250} height={13} rx={6} className="fill-line-strong" />
        <g transform={`translate(${x} ${y + 149})`}>{inner}</g>
      </g>
    );
  };
  return (
    <g>
      <path d="M400 180V385M335 390h130" className="stroke-line-strong" strokeWidth={10} strokeLinecap="round" fill="none" />
      <path d={`M${x1} ${y1}L${x2} ${y2}`} className="stroke-line-strong" strokeWidth={10} strokeLinecap="round" />
      <circle cx={400} cy={180} r={12} className="fill-ink" />
      {pan(-1, left)}
      {pan(1, right)}
    </g>
  );
}

/** The left pan: the boxes (two to a row), then the loose ones beside them in columns of three. */
const boxSpot = (i: number, a: number) => [a === 1 ? -60 : -80 + (i % 2) * 62, -Math.floor(i / 2) * 62] as const;
const looseSpot = (i: number) => [46 + Math.floor(i / 3) * 29, -(i % 3) * 29] as const;

function BalanceScene({ show, p }: { show: Balance; p: number }) {
  const { t } = useI18n();
  const { a, b, c, variable, stage } = show;
  const rest = c - b;
  const x = rest / a;
  const ax = `${a === 1 ? '' : a}${variable}`;
  const boxes = (lit = false) => times(a).map((i) => <Box key={i} x={boxSpot(i, a)[0]} y={boxSpot(i, a)[1]} label="?" smile={lit} />);
  const equation = (text: string) => <Words x={400} y={62} size={52} hand>{text}</Words>;
  const caption = (text: string, from: number) => (p > from ? <Words x={400} y={437} size={24} opacity={phase(p, from, from + 0.08)}>{text}</Words> : null);

  if (stage === 'puzzle') {
    const drop = (from: number) => pop(phase(p, from, from + 0.12));
    return (
      <g>
        {p > 0.55 ? equation(`${ax} + ${b} = ${c}`) : null}
        {times(a).map((i) => (p > 0.1 + i * 0.05 ? <Box key={i} x={(a > 2 ? 80 : 150) + (i % 2) * 68} y={mix(-20, 270 - Math.floor(i / 2) * 68, drop(0.1 + i * 0.05))} label="?" /> : null))}
        {p > 0.3 ? <Words x={300} y={255} size={52}>+</Words> : null}
        {times(b).map((i) => (p > 0.32 + i * 0.02 ? <Unit key={i} x={390 + slot(i, 3)[0]} y={mix(-20, 255 + slot(i, 3)[1], drop(0.32 + i * 0.02))} /> : null))}
        {p > 0.48 ? <Words x={495} y={255} size={52}>=</Words> : null}
        {times(c).map((i) => (p > 0.5 + i * 0.012 ? <Unit key={i} x={640 + slot(i, 6)[0]} y={mix(-20, 285 + slot(i, 6)[1], drop(0.5 + i * 0.012))} /> : null))}
        {caption(t('video.inside'), 0.75)}
      </g>
    );
  }

  if (stage === 'balance' || stage === 'remove') {
    const removing = stage === 'remove';
    const goL = removing ? ease(phase(p, 0.22, 0.38)) : 0;
    const goR = removing ? ease(phase(p, 0.6, 0.75)) : 0;
    const tilt = removing ? 11 * phase(p, 0.34, 0.44) * (1 - ease(phase(p, 0.68, 0.8))) : Math.sin(p * 30) * 5 * (1 - phase(p, 0.1, 0.6));
    const left = (
      <g>
        {boxes()}
        {goL < 1 ? times(b).map((i) => <Unit key={i} x={looseSpot(i)[0] - goL * 230} y={looseSpot(i)[1] - Math.sin(goL * Math.PI) * 110 - goL * 40} opacity={1 - goL} />) : null}
      </g>
    );
    const right = times(c).map((i) => {
      const [dx, dy] = slot(i, 6);
      if (i < rest) return <Unit key={i} x={dx} y={dy} />;
      return goR < 1 ? <Unit key={i} x={dx + goR * 180} y={dy - Math.sin(goR * Math.PI) * 100 - goR * 40} opacity={1 - goR} /> : null;
    });
    const line = !removing || p < 0.22 ? `${ax} + ${b} = ${c}` : p < 0.6 ? `${ax} + ${b} − ${b} = ${c}` : p < 0.8 ? `${ax} + ${b} − ${b} = ${c} − ${b}` : `${ax} = ${rest}`;
    return (
      <g>
        <Scale tilt={tilt} left={left} right={right} />
        {equation(line)}
        {removing && p > 0.38 && p < 0.68 ? <Words x={400} y={122} className="fill-pen">{t('video.tipping')}</Words> : null}
        {caption(t(removing ? 'video.sameBoth' : 'video.level'), removing ? 0.8 : 0.7)}
      </g>
    );
  }

  const column = (i: number) => (800 / a) * (i + 0.5);

  if (stage === 'share') {
    return (
      <g>
        {times(a - 1).map((i) => <path key={i} d={`M${(800 / a) * (i + 1)} 110V420`} className="stroke-line-strong" strokeWidth={3} strokeDasharray="9 9" opacity={phase(p, 0.25, 0.4)} />)}
        {times(a).map((i) => <Box key={i} x={mix(400 - (a - 1) * 34 + i * 68 - 160, column(i), ease(phase(p, 0.2, 0.4)))} y={mix(300, 175, ease(phase(p, 0.2, 0.4)))} label="?" smile={p > 0.5 + (i / a) * 0.3} />)}
        {times(rest).map((n) => {
          const group = n % a;
          const k = Math.floor(n / a);
          const move = ease(phase(p, 0.45 + (group / a) * 0.3 + k * 0.004, 0.62 + (group / a) * 0.3 + k * 0.004));
          const from = slot(n, 6);
          const to = slot(k, a > 2 ? 3 : 4);
          return <Unit key={n} x={mix(560 + from[0], column(group) + to[0], move)} y={mix(300 + from[1], 390 + to[1] * (x > 12 ? 0.8 : 1), move) - Math.sin(move * Math.PI) * 50} />;
        })}
        {equation(p < 0.4 || a === 1 ? `${ax} = ${rest}` : `${ax} ÷ ${a} = ${rest} ÷ ${a}`)}
      </g>
    );
  }

  if (stage === 'open') {
    const open = ease(phase(p, 0.4, 0.55));
    const per = a > 2 ? 4 : 6;
    return (
      <g>
        {times(a).map((i) => (
          <g key={i}>
            {open > 0 ? times(x).map((k) => <Unit key={k} x={column(i) + slot(k, per)[0]} y={mix(280, 205 + slot(k, per)[1] * (x > 18 ? 0.7 : 1), pop(open))} opacity={open} />) : null}
            <Box x={column(i) + (p > 0.05 && p < 0.4 ? Math.sin(p * 260) * 4 : 0)} y={325} s={1.3} label={open > 0.5 ? String(x) : '?'} smile={open > 0.5} />
          </g>
        ))}
        {equation(`${ax} = ${rest}`)}
        {p > 0.6 ? <g transform={`translate(400 425) scale(${pop(phase(p, 0.6, 0.75))})`}><Words x={0} y={0} size={76} hand>{`${variable} = ${x}`}</Words></g> : null}
      </g>
    );
  }

  return (
    <g>
      {equation(`${variable} = ${x}?`)}
      <Words x={360} y={220} size={68} hand opacity={phase(p, 0.1, 0.2)}>{a === 1 ? `${x} + ${b}` : `${a} × ${x} + ${b}`}</Words>
      <Words x={565} y={220} size={68} hand opacity={phase(p, 0.45, 0.55)}>{`= ${c}`}</Words>
      {p > 0.55 ? <path d="M650 200l24 24l48 -58" fill="none" className="stroke-positive" strokeWidth={13} strokeLinecap="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - ease(phase(p, 0.55, 0.65))} /> : null}
      {times(a).map((i) => <Box key={i} x={400 - (a - 1) * 40 + i * 80} y={390 - Math.abs(Math.sin(p * 25)) * 24 * phase(p, 0.6, 0.65) * (1 - phase(p, 0.85, 1))} label={String(x)} smile />)}
    </g>
  );
}

function NumberLine({ show, p }: { show: Extract<Show, { type: 'numberline' }>; p: number }) {
  const stops = show.jumps.reduce<number[]>((all, j) => [...all, all[all.length - 1] + j], [show.start]);
  const low = Math.min(...stops) - 2;
  const high = Math.max(...stops) + 2;
  const X = (v: number) => 40 + ((v - low) / (high - low)) * 720;
  const drawn = Math.min(show.drawn ?? 0, show.jumps.length); // made in an earlier scene
  const done = drawn + clamp((p - 0.1) / 0.75) * (show.jumps.length - drawn);
  const i = Math.min(show.jumps.length - 1, Math.floor(done));
  const part = done >= show.jumps.length ? 1 : ease(done - i);
  const at = mix(stops[i], stops[i + 1], part);
  const every = high - low > 18 ? 5 : 1;
  return (
    <g>
      <path d="M20 300H780" className="stroke-line-strong" strokeWidth={5} strokeLinecap="round" />
      {times(high - low + 1).map((k) => (
        <g key={k}>
          <path d={`M${X(low + k)} ${(low + k) % every ? 294 : 288}V312`} className="stroke-line-strong" strokeWidth={2} />
          {(low + k) % every ? null : <Words x={X(low + k)} y={342} size={20}>{low + k}</Words>}
        </g>
      ))}
      {show.jumps.map((j, n) => {
        const shown = clamp(done - n);
        const [from, to] = [X(stops[n]), X(stops[n + 1])];
        // Each later jump arches higher, so the labels of jumps over the same numbers stay apart.
        const top = 250 - Math.min(150, Math.abs(to - from) * 0.25) - n * 44;
        return shown > 0 ? (
          <g key={n}>
            <path d={`M${from} 290Q${(from + to) / 2} ${top} ${to} 290`} fill="none" className={j > 0 ? 'stroke-positive' : 'stroke-pen'} strokeWidth={5} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - ease(shown)} />
            <Words x={(from + to) / 2} y={(290 + top) / 2 - 14} size={30} opacity={shown}>{j > 0 ? `+${j}` : `−${-j}`}</Words>
          </g>
        ) : null;
      })}
      <circle cx={X(at)} cy={300 - Math.sin(part * Math.PI) * 40} r={15} className="fill-accent" />
      <Words x={400} y={410} size={52} hand>{`${show.start}${show.jumps.slice(0, Math.ceil(done)).map((j) => (j > 0 ? ` + ${j}` : ` − ${-j}`)).join('')}${done >= show.jumps.length ? ` = ${stops[stops.length - 1]}` : ''}`}</Words>
    </g>
  );
}

/** An arc of {@code degrees} at a corner, starting at {@code from} (degrees, anticlockwise from the right). */
function Angle({ x, y, from, degrees, label, opacity, className }: { x: number; y: number; from: number; degrees: number; label: string; opacity: number; className: string }) {
  const point = (deg: number, r: number) => [x + r * Math.cos((deg * Math.PI) / 180), y - r * Math.sin((deg * Math.PI) / 180)];
  const [sx, sy] = point(from, 48);
  const [ex, ey] = point(from + degrees, 48);
  const [lx, ly] = point(from + degrees / 2, 84);
  return (
    <g opacity={opacity}>
      <path d={`M${sx} ${sy}A48 48 0 0 0 ${ex} ${ey}`} fill="none" className={className} strokeWidth={5} />
      <Words x={lx} y={ly + 9} size={28}>{label}</Words>
    </g>
  );
}

function Angles({ show, p }: { show: Extract<Show, { type: 'angles' }>; p: number }) {
  const found = show.reveal === 'done' || (show.reveal !== 'no' && p > 0.65);
  const last = found ? `${show.missing}°` : '?';
  const sum = `180° − ${show.known.map((k) => `${k}°`).join(' − ')} = ${last}`;
  const shown = (n: number) => phase(p, 0.1 + n * 0.2, 0.22 + n * 0.2);
  let picture: ReactNode;
  if (show.shape === 'triangle') {
    const [A, B] = show.known.map((k) => (k * Math.PI) / 180);
    // Where the two sides meet, for a base of 1; then sized to fit.
    const across = Math.tan(B) / (Math.tan(A) + Math.tan(B));
    const up = across * Math.tan(A);
    const base = Math.min(520, 280 / Math.abs(up), 520 / Math.max(1, Math.abs(across) * 2 - 1));
    const left = 400 - base / 2;
    const [tx, ty] = [left + across * base, 390 - up * base];
    const down = 180 + show.known[0];
    picture = (
      <g>
        <path d={`M${left} 390H${left + base}L${tx} ${ty}Z`} fill="none" className="stroke-ink" strokeWidth={5} strokeLinejoin="round" />
        <Angle x={left} y={390} from={0} degrees={show.known[0]} label={`${show.known[0]}°`} opacity={shown(0)} className="stroke-accent" />
        <Angle x={left + base} y={390} from={180 - show.known[1]} degrees={show.known[1]} label={`${show.known[1]}°`} opacity={shown(1)} className="stroke-accent" />
        <Angle x={tx} y={ty} from={down} degrees={show.missing} label={last} opacity={show.reveal === 'done' ? 1 : shown(2)} className="stroke-pen" />
      </g>
    );
  } else {
    const parts = [...show.known, show.missing];
    const starts = parts.map((_, i) => parts.slice(0, i).reduce((s, v) => s + v, 0));
    picture = (
      <g>
        <path d="M110 330H690" className="stroke-ink" strokeWidth={6} strokeLinecap="round" />
        {starts.slice(1).map((s) => <path key={s} d={`M400 330L${400 + 230 * Math.cos((s * Math.PI) / 180)} ${330 - 230 * Math.sin((s * Math.PI) / 180)}`} className="stroke-ink" strokeWidth={5} strokeLinecap="round" />)}
        {parts.map((degrees, i) => <Angle key={i} x={400} y={330} from={starts[i]} degrees={degrees} label={i === parts.length - 1 ? last : `${degrees}°`} opacity={shown(i)} className={i === parts.length - 1 ? 'stroke-pen' : 'stroke-accent'} />)}
      </g>
    );
  }
  return (
    <g>
      {picture}
      <Words x={400} y={62} size={48} hand opacity={phase(p, 0.5, 0.6)}>{sum}</Words>
    </g>
  );
}

export default function Animation({ show, p }: { show: Show; p: number }) {
  const { t } = useI18n();
  return (
    <svg viewBox="0 0 800 450" className="block h-auto w-full" role="img" aria-label={t('video.picture')}>
      {show.type === 'balance' ? <BalanceScene show={show} p={p} /> : show.type === 'numberline' ? <NumberLine show={show} p={p} /> : <Angles show={show} p={p} />}
    </svg>
  );
}
