'use client';

import { useEffect, useState } from 'react';
import type { Step } from '@/content/lessons';
import { Button } from '@/ui/v2/Button';
import { StepCard } from '../LessonPlayer';
import Notepad from './Notepad';

/** `t` is how far the voice is through this part, in seconds; `done` marks the part finished. */
export interface SceneProps { t: number; done: () => void; steps: Step[]; scope: string }

const PAPER = 'w-full max-w-[520px] rounded-t-md bg-[#fffdf6] text-[#1d1b18]';
const MATHS = 'font-serif text-step-2 font-bold text-ink';
const INK = '#1d1b18';

function Choices({ ask, options, right, wrong, yes, done, pad }: {
  ask: string; options: string[]; right: number; wrong: (i: number) => string; yes: string; done: () => void; pad: string;
}) {
  const [picked, setPicked] = useState<number | null>(null);
  return (
    <div className="flex flex-col items-center gap-2">
      <p className="text-step-0 text-ink">{ask}</p>
      <div className="flex flex-wrap justify-center gap-2">
        {options.map((o, i) => <Button key={o} variant="secondary" onClick={() => { setPicked(i); if (i === right) done(); }}>{o}</Button>)}
      </div>
      <p role="status" className={`text-step-0 font-semibold ${picked === right ? 'text-positive' : 'text-pen'}`}>
        {picked === null ? '' : picked === right ? yes : wrong(picked)}
      </p>
      <Notepad id={pad} />
    </div>
  );
}

function Tile({ x, y, w, h, fill, label }: { x: number; y: number; w: number; h: number; fill: string; label?: string }) {
  return (
    <>
      <rect x={x} y={y} width={w} height={h} fill={fill} stroke={INK} strokeWidth={2} />
      {label && <text x={x + w / 2} y={y + h / 2 + 6} textAnchor="middle" fill={INK} fontSize={18}>{label}</text>}
    </>
  );
}

function Guess({ done, scope }: SceneProps) {
  const why = ['Try x = −1: 1 − 6 + 5 = 0, which is smaller than 5.', 'Try x = −3: 9 − 18 + 5 = −4. It goes below zero.', '', 'It never gets that low. Keep your guess in mind and watch.'];
  return (
    <>
      <p className={MATHS}>x² + 6x + 5</p>
      <Choices ask="What is the smallest value this can ever be?" options={['5', '0', '−4', '−9']} right={2} wrong={(i) => why[i]} yes="Good instinct. Now see why." done={done} pad={`${scope}:guess`} />
      <Button variant="secondary" onClick={done}>I am not sure yet</Button>
    </>
  );
}

const SLIDE = { transition: 'transform 1.4s cubic-bezier(.6,0,.2,1), opacity .8s' };

function See({ t, done }: SceneProps) {
  const [skip, setSkip] = useState(false);
  const at = skip ? 99 : t;
  const shown = at > 16.5;
  useEffect(() => { if (shown) done(); }, [shown, done]); // watching to the end finishes the part
  return (
    <>
      <svg viewBox="0 0 460 330" className={PAPER} role="img" aria-label="A square of side x and a strip of area six x, cut in two to make most of a bigger square">
        <Tile x={60} y={20} w={170} h={170} fill="#cfe0ff" label="x²" />
        <Tile x={230} y={20} w={60} h={170} fill="#ffe2a8" label="3x" />
        <g style={{ ...SLIDE, transformOrigin: '320px 105px', transform: at > 8.2 ? 'translate(-175px,115px) rotate(90deg)' : at > 5.2 ? 'translate(16px,0)' : 'none' }}>
          <Tile x={290} y={20} w={60} h={170} fill="#ffe2a8" />
          <text x={320} y={111} textAnchor="middle" fill={INK} fontSize={18} opacity={at > 8.2 ? 0 : 1}>3x</text>
        </g>
        <text x={145} y={226} textAnchor="middle" fill={INK} fontSize={18} style={SLIDE} opacity={at > 9.6 ? 1 : 0}>3x</text>
        <g style={SLIDE} opacity={at > 13.5 ? 1 : 0}>
          <rect x={230} y={190} width={60} height={60} fill="#f6b8b2" stroke="#c0362c" strokeWidth={3} strokeDasharray="6 4" />
          <text x={260} y={226} textAnchor="middle" fill={INK} fontSize={18}>9</text>
        </g>
      </svg>
      <p className={MATHS}>{at > 16.5 ? 'x² + 6x = (x + 3)² − 9' : 'x² + 6x'}</p>
      {!shown && <Button variant="secondary" onClick={() => setSkip(true)}>Show the whole picture</Button>}
    </>
  );
}

function Build({ done, scope }: SceneProps) {
  const [k, setK] = useState(1);
  const s = 14 * k;
  return (
    <>
      <p className={MATHS}>x² + 10x</p>
      <svg viewBox="0 0 460 340" className={PAPER} role="img" aria-label={`Two strips ${k} wide around a square`}>
        <Tile x={60} y={20} w={170} h={170} fill="#cfe0ff" label="x²" />
        <Tile x={230} y={20} w={s} h={170} fill="#ffe2a8" label={`${k}x`} />
        <Tile x={60} y={190} w={170} h={s} fill="#ffe2a8" label={k > 1 ? `${k}x` : undefined} />
        <rect x={230} y={190} width={s} height={s} fill="#f6b8b2" stroke="#c0362c" strokeDasharray="6 4" />
      </svg>
      <label className="flex w-full max-w-[380px] flex-col items-center gap-1 text-ink">
        <span>Width of each strip: <b>{k}</b></span>
        <input type="range" min={1} max={10} value={k} onChange={(e) => setK(+e.target.value)} className="w-full" />
      </label>
      <p className={`font-semibold ${k === 5 ? 'text-positive' : 'text-pen'}`}>{k === 5 ? '5x + 5x = 10x. Now, how big is the missing corner?' : `Your strips make ${2 * k}x. You need exactly 10x.`}</p>
      {k === 5 && <Choices ask="x² + 10x = (x + 5)² − ?" options={['5', '10', '25', '100']} right={2} wrong={() => 'The corner is a square. Its side is the width of a strip.'} yes="Yes. Half of 10 is 5, and the corner is 5² = 25." done={done} pad={`${scope}:build`} />}
    </>
  );
}

const num = (v: number) => (v < 0 ? `−${-v}` : `${v}`);
const signed = (v: number) => (v < 0 ? `− ${-v}` : `+ ${v}`);
const X = (x: number) => 200 + x * 25;

function Graph({ f, mark, unit = 20, zero = 160, band }: {
  f: (x: number) => number; mark?: [number, number]; unit?: number; zero?: number; band?: [number, number];
}) {
  const Y = (y: number) => zero - y * unit;
  const path = (from: number, to: number) => {
    let d = '';
    for (let x = from; x <= to + 0.001; x += 0.2) d += `${d ? 'L' : 'M'}${X(x)} ${Y(f(x))}`;
    return d;
  };
  return (
    <svg viewBox="0 0 400 300" className={PAPER} role="img" aria-label="Graph of the quadratic">
      <path d={`M0 ${Y(0)}H400M${X(0)} 0V300`} stroke="#9b9484" fill="none" />
      <path d={path(-8, 8)} fill="none" stroke="#24408f" strokeWidth={band ? 1.5 : 4} />
      {band && <path d={path(band[0], band[1])} fill="none" stroke="#c0362c" strokeWidth={6} />}
      {mark && (
        <>
          <circle cx={X(mark[0])} cy={Y(mark[1])} r={7} fill="#c0362c" />
          <text x={X(mark[0]) + 12} y={Y(mark[1]) + 20} fill={INK} fontSize={17}>({num(mark[0])}, {num(mark[1])})</text>
        </>
      )}
    </svg>
  );
}

function Slider({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (v: number) => void }) {
  return (
    <label className="flex w-full max-w-[380px] flex-col items-center gap-1 text-ink">
      <span>{label}</span>
      <input type="range" min={min} max={max} value={value} onChange={(e) => onChange(+e.target.value)} className="w-full" />
    </label>
  );
}

function Move({ done }: SceneProps) {
  const [h, setH] = useState(0);
  const [v, setV] = useState(0);
  const hit = h === -3 && v === -4;
  const move = (nh: number, nv: number) => { setH(nh); setV(nv); if (nh === -3 && nv === -4) done(); };
  return (
    <>
      <p className={MATHS}>y = (x {signed(-h)})² {signed(v)}</p>
      <Graph f={(x) => (x - h) ** 2 + v} mark={[h, v]} />
      <Slider label="Move left and right" value={h} min={-6} max={6} onChange={(n) => move(n, v)} />
      <Slider label="Move up and down" value={v} min={-6} max={6} onChange={(n) => move(h, n)} />
      <p role="status" className={`font-semibold ${hit ? 'text-positive' : 'text-ink'}`}>
        {hit ? 'That is (x + 3)² − 4, which is x² + 6x + 5. The smallest value is −4.' : 'Goal: put the lowest point at (−3, −4).'}
      </p>
    </>
  );
}

/** Lines of working that appear one at a time, then a question on the same method. */
function Working({ t, lines, every, children }: { t: number; lines: string[]; every: number; children: React.ReactNode }) {
  const [tapped, setTapped] = useState(1);
  const shown = Math.min(lines.length, Math.max(tapped, 1 + Math.floor(t / every)));
  return (
    <>
      <div className="flex flex-col items-center gap-2">
        {lines.slice(0, shown).map((l) => <p key={l} className={`${MATHS} motion-safe:animate-pulse`} style={{ animationIterationCount: 1 }}>{l}</p>)}
      </div>
      {shown < lines.length ? <Button variant="secondary" onClick={() => setTapped(shown + 1)}>Next line</Button> : children}
    </>
  );
}

function Coefficient({ t, done, scope }: SceneProps) {
  return (
    <Working t={t} every={3.6} lines={['3x² + 12x + 5', '= 3(x² + 4x) + 5', '= 3[(x + 2)² − 4] + 5', '= 3(x + 2)² − 12 + 5', '= 3(x + 2)² − 7']}>
      <Choices ask="Your turn: 2x² − 8x + 3 = ?" options={['2(x − 2)² − 5', '2(x − 2)² − 1', '2(x − 4)² − 29']} right={0}
        wrong={(i) => (i === 1 ? 'The −4 inside the bracket must be multiplied by 2 as well.' : 'Take the 2 out first, then halve −4, not −8.')}
        yes="Yes: 2[(x − 2)² − 4] + 3 = 2(x − 2)² − 5." done={done} pad={`${scope}:coefficient`} />
    </Working>
  );
}

function Negative({ done, scope }: SceneProps) {
  const [a, setA] = useState(1);
  const [flipped, setFlipped] = useState(false);
  return (
    <>
      <p className={MATHS}>y = {num(a)}(x − 1)² + 2</p>
      <Graph f={(x) => a * (x - 1) ** 2 + 2} mark={[1, 2]} />
      <Slider label={`The number in front: ${num(a)}`} value={a} min={-3} max={3} onChange={(v) => { const n = v === 0 ? (v > a ? 1 : -1) : v; setA(n); if (n < 0) setFlipped(true); }} />
      {flipped && <Choices ask="What is the greatest value of 9 − (x − 3)²?" options={['3', '9', '−9']} right={1}
        wrong={(i) => (i === 0 ? '3 is where it happens, not the value.' : 'The square is subtracted from 9, so 9 is the most you can get.')}
        yes="Yes. The greatest value is 9, when x = 3." done={done} pad={`${scope}:negative`} />}
    </>
  );
}

function Solve({ t, done, scope }: SceneProps) {
  return (
    <Working t={t} every={2.6} lines={['x² + 6x − 11 = 0', '(x + 3)² − 20 = 0', '(x + 3)² = 20', 'x + 3 = ±√20', 'x = −3 ± 2√5']}>
      <Choices ask="Your turn: solve (x − 4)² = 7." options={['x = 4 + √7', 'x = 4 ± √7', 'x = −4 ± √7']} right={1}
        wrong={(i) => (i === 0 ? 'There are two roots. Take the negative one too.' : 'x − 4 = ±√7, so add 4 to both sides.')}
        yes="Yes. Both roots, and exact." done={done} pad={`${scope}:solve`} />
    </Working>
  );
}

function Range({ done, scope }: SceneProps) {
  const [from, setFrom] = useState(3);
  const [to, setTo] = useState(5);
  const f = (x: number) => (x - 2) ** 2 + 5;
  const inside = from <= 2 && to >= 2;
  const low = inside ? 5 : Math.min(f(from), f(to));
  const [seen, setSeen] = useState(false);
  return (
    <>
      <p className={MATHS}>y = (x − 2)² + 5, {num(from)} ≤ x ≤ {num(to)}</p>
      <Graph f={f} unit={7} zero={280} band={[from, to]} />
      <Slider label="Left end" value={from} min={-2} max={6} onChange={(v) => { const n = Math.min(v, to); setFrom(n); if (n <= 2 && to >= 2) setSeen(true); }} />
      <Slider label="Right end" value={to} min={-2} max={6} onChange={(v) => { const n = Math.max(v, from); setTo(n); if (from <= 2 && n >= 2) setSeen(true); }} />
      <p role="status" className="font-serif text-step-1 text-ink">{low} ≤ y ≤ {Math.max(f(from), f(to))} {inside ? '(the vertex is inside)' : '(the vertex is outside, so use the ends)'}</p>
      {seen && <Choices ask="For 0 ≤ x ≤ 3, the values of y are:" options={['6 ≤ y ≤ 9', '5 ≤ y ≤ 9', '5 ≤ y ≤ 6']} right={1}
        wrong={(i) => (i === 0 ? 'x = 2 is inside, so the least value is at the vertex.' : 'Check the left end: at x = 0, y = 9.')}
        yes="Yes: least at the vertex, greatest at the far end." done={done} pad={`${scope}:range`} />}
    </>
  );
}

function Checks({ steps, done, scope }: SceneProps) {
  const [i, setI] = useState(0);
  return i < steps.length
    ? <div className="w-full text-left"><StepCard key={i} step={steps[i]} n={i + 1} of={steps.length} onNext={() => { if (i + 1 === steps.length) done(); setI(i + 1); }} /><Notepad key={`pad-${i}`} id={`${scope}:checks-${i}`} /></div>
    : <p className="font-semibold text-positive">All checks done. Now write it.</p>;
}

export const SCENES: { id: string; name: string; Scene: (p: SceneProps) => React.ReactNode }[] = [
  { id: 'guess', name: 'Guess', Scene: Guess },
  { id: 'see', name: 'See it', Scene: See },
  { id: 'build', name: 'Build it', Scene: Build },
  { id: 'move', name: 'Move it', Scene: Move },
  { id: 'coefficient', name: '3x² and more', Scene: Coefficient },
  { id: 'negative', name: 'Upside down', Scene: Negative },
  { id: 'solve', name: 'Solve', Scene: Solve },
  { id: 'range', name: 'Ranges', Scene: Range },
  { id: 'checks', name: 'Checks', Scene: Checks },
];
