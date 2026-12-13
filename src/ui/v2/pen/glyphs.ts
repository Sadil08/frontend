/**
 * Deterministic hand-drawn paths for the pen layer. Everything is a pure function of (kind, seed): the same mark
 * always draws the same stroke, so snapshots, SSR and hydration agree and a re-render never "re-draws" differently.
 * No font is involved (UI-PLAN decision 3); letters are simple stroke paths.
 */

/** Small seeded PRNG (mulberry32). Returns a function giving numbers in [0, 1). */
export function seededRandom(seed: string): () => number {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const r2 = (n: number) => Math.round(n * 100) / 100;

export type GlyphKind = 'tick' | 'cross' | 'wave';

/** Base shapes on a 24x24 grid: sequences of segments. M = move, L = line, C = cubic (3 points). */
type Seg = ['M' | 'L', number, number] | ['C', number, number, number, number, number, number];
const BASE: Record<GlyphKind, Seg[]> = {
  tick: [['M', 3.5, 13.2], ['L', 9, 19], ['L', 20.5, 4.6]],
  cross: [['M', 5, 5], ['L', 19, 19], ['M', 19, 5], ['L', 5, 19]],
  wave: [['M', 2, 15], ['C', 5, 10, 7, 10, 9, 15], ['C', 11, 20, 13, 20, 15, 15], ['C', 17, 10, 19, 10, 22, 15]],
};

export interface GlyphShape {
  d: string;
  /** degrees, -4..+2 as in the plan */
  rotate: number;
  viewBox: string;
}

export function glyphShape(kind: GlyphKind, seed: string): GlyphShape {
  const rnd = seededRandom(`${kind}:${seed}`);
  const jitter = (v: number) => r2(Math.min(23.5, Math.max(0.5, v + (rnd() - 0.5) * 1.4)));
  const d = BASE[kind]
    .map((s) => (s[0] === 'C' ? `C${[1, 2, 3, 4, 5, 6].map((i) => jitter(s[i] as number)).join(' ')}` : `${s[0]}${jitter(s[1] as number)} ${jitter(s[2] as number)}`))
    .join(' ');
  return { d, rotate: r2(-4 + rnd() * 6), viewBox: '0 0 24 24' };
}

/* ---- handwritten codes (M1, A1, B1, C1, A0 ...) ---------------------------------------------------------------- */

/** Polyline strokes on a 10 wide x 14 tall grid. */
const LETTERS: Record<string, number[][][]> = {
  M: [[[0, 14], [0, 0], [5, 8], [10, 0], [10, 14]]],
  A: [[[0, 14], [5, 0], [10, 14]], [[2, 9], [8, 9]]],
  B: [[[0, 14], [0, 0], [6, 0], [9, 2], [9, 5], [6, 7], [0, 7]], [[6, 7], [10, 9], [10, 12], [7, 14], [0, 14]]],
  C: [[[10, 2], [7, 0], [3, 0], [0, 3], [0, 11], [3, 14], [7, 14], [10, 12]]],
  '0': [[[5, 0], [1, 3], [0, 7], [1, 11], [5, 14], [9, 11], [10, 7], [9, 3], [5, 0]]],
  '1': [[[2, 3], [6, 0], [6, 14]]],
  '2': [[[1, 3], [4, 0], [8, 0], [10, 3], [9, 6], [0, 14], [10, 14]]],
  '3': [[[1, 1], [5, 0], [9, 2], [9, 5], [4, 7], [9, 9], [10, 12], [6, 14], [1, 13]]],
  '4': [[[8, 14], [8, 0], [0, 10], [10, 10]]],
  '5': [[[9, 0], [2, 0], [1, 6], [6, 5], [10, 8], [9, 12], [5, 14], [0, 13]]],
  '6': [[[9, 1], [4, 0], [0, 5], [0, 11], [4, 14], [9, 12], [9, 8], [4, 7], [0, 9]]],
  '7': [[[0, 0], [10, 0], [4, 14]]],
  '8': [[[5, 7], [1, 5], [2, 1], [5, 0], [8, 1], [9, 5], [5, 7], [0, 10], [1, 13], [5, 14], [9, 13], [10, 10], [5, 7]]],
  '9': [[[9, 5], [5, 7], [1, 5], [1, 1], [5, 0], [9, 2], [9, 8], [5, 14], [1, 13]]],
};
export const SUPPORTED_CODE_CHARS = Object.keys(LETTERS).join('');
export const CODE_PATTERN = /^[MABC][0-9]{1,2}$/;

export interface CodeShape {
  d: string;
  width: number;
  height: number;
  rotate: number;
}

/** Path for a mark code such as "M1". Throws for characters outside the stroke set (callers validate with CODE_PATTERN). */
export function codeShape(code: string, seed: string): CodeShape {
  const rnd = seededRandom(`code:${code}:${seed}`);
  const advance = 13;
  const pad = 1.5;
  let d = '';
  [...code].forEach((ch, ci) => {
    const strokes = LETTERS[ch];
    if (!strokes) throw new Error(`No stroke path for "${ch}"`);
    const dx = ci * advance + pad;
    const wobble = (rnd() - 0.5) * 1.6;
    for (const stroke of strokes) {
      d += stroke.map(([x, y], i) => `${i ? 'L' : 'M'}${r2(x + dx + (rnd() - 0.5) * 0.9)} ${r2(y + pad + wobble + (rnd() - 0.5) * 0.9)}`).join(' ') + ' ';
    }
  });
  return { d: d.trim(), width: code.length * advance - 3 + pad * 2, height: 14 + pad * 2, rotate: r2(-4 + rnd() * 6) };
}

/* ---- circle round an error ------------------------------------------------------------------------------------- */

/** Open, slightly overshooting loop on a 100 x 60 box, as a smooth closed-ish Catmull-Rom path. */
export function circlePath(seed: string): { d: string; rotate: number } {
  const rnd = seededRandom(`circle:${seed}`);
  const n = 9;
  const start = rnd() * Math.PI * 2;
  const pts: Array<[number, number]> = [];
  for (let i = 0; i <= n; i++) {
    const a = start + (i / n) * Math.PI * 2 * 1.06; // 6 percent overshoot: the pen does not close exactly
    const grow = 1 + (i / n) * 0.05;
    const rx = (46 + (rnd() - 0.5) * 3) * grow;
    const ry = (26 + (rnd() - 0.5) * 3) * grow;
    pts.push([r2(50 + Math.cos(a) * rx), r2(30 + Math.sin(a) * ry)]);
  }
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const c1 = [r2(p1[0] + (p2[0] - p0[0]) / 6), r2(p1[1] + (p2[1] - p0[1]) / 6)];
    const c2 = [r2(p2[0] - (p3[0] - p1[0]) / 6), r2(p2[1] - (p3[1] - p1[1]) / 6)];
    d += ` C${c1[0]} ${c1[1]} ${c2[0]} ${c2[1]} ${p2[0]} ${p2[1]}`;
  }
  return { d, rotate: r2(-2 + rnd() * 3) };
}

/* ---- accessible text ------------------------------------------------------------------------------------------- */

export type MarkState = 'awarded' | 'lost' | 'review';

/** "M" method, "A" accuracy, "B" independent, "C" communication (as used in the marking output). */
export function codeMeaning(code: string): string {
  switch (code[0]) {
    case 'M':
      return 'method mark';
    case 'A':
      return 'accuracy mark';
    case 'B':
      return 'independent mark';
    case 'C':
      return 'communication mark';
    default:
      return 'mark';
  }
}

export const GLYPH_FOR_STATE: Record<MarkState, GlyphKind> = { awarded: 'tick', lost: 'cross', review: 'wave' };

const STATE_WORD: Record<MarkState, string> = { awarded: 'awarded', lost: 'lost', review: 'needs review' };

/** The screen-reader name of a mark, e.g. "M1 awarded, method mark: you factorised correctly. Open explanation". */
export function markLabel(opts: { code: string; state: MarkState; reason?: string; interactive?: boolean }): string {
  const base = `${opts.code} ${STATE_WORD[opts.state]}, ${codeMeaning(opts.code)}`;
  const withReason = opts.reason ? `${base}: ${opts.reason}` : base;
  return opts.interactive ? `${withReason}. Open explanation` : withReason;
}

export const GLYPH_LABEL: Record<GlyphKind, string> = {
  tick: 'Tick: mark awarded',
  cross: 'Cross: mark lost',
  wave: 'Wavy underline: needs review',
};
