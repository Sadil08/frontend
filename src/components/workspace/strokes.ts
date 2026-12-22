/**
 * Pure stroke model for the writing pad: no DOM, no canvas. Strokes are kept as data
 * (points with position, pressure, time) so they can be saved as strokesJson, redrawn at any
 * size, undone and erased by hit-testing.
 */

export interface Point {
  x: number;
  y: number;
  /** pressure 0..1 (mice report 0.5 while pressed; 0 means "unknown") */
  p: number;
  /** milliseconds since the stroke began's time origin (event timestamp) */
  t: number;
}

export interface Stroke {
  id: string;
  /** base line width in CSS px; pressure modulates it per segment */
  width: number;
  points: Point[];
}

export interface BoundingBox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
}

export interface History {
  past: Stroke[][];
  present: Stroke[];
  future: Stroke[][];
}

export const MAX_HISTORY = 100;
export const DEFAULT_PEN_WIDTH = 3;
export const DEFAULT_ERASER_RADIUS = 12;

let counter = 0;
export const newStrokeId = (): string => `s${Date.now().toString(36)}${(counter++).toString(36)}`;

/** Line width for a pressure reading: 0.5x..1.5x of base. Unknown pressure (0) is treated as 0.5. */
export function widthForPressure(base: number, p: number): number {
  const pressure = !p || p <= 0 ? 0.5 : Math.min(1, p);
  return base * (0.5 + pressure);
}

/* ---------- history (undo / redo) ---------- */

export const emptyHistory = (strokes: Stroke[] = []): History => ({ past: [], present: strokes, future: [] });
export const canUndo = (h: History) => h.past.length > 0;
export const canRedo = (h: History) => h.future.length > 0;

/** Record a new state as one undo step; clears redo. */
export function pushState(h: History, next: Stroke[]): History {
  if (next === h.present) return h;
  return { past: [...h.past, h.present].slice(-MAX_HISTORY), present: next, future: [] };
}

/** Replace the present without adding an undo step (used while a gesture is in progress). */
export function setPresent(h: History, next: Stroke[]): History {
  return next === h.present ? h : { ...h, present: next };
}

export function undo(h: History): History {
  if (!canUndo(h)) return h;
  const past = h.past.slice(0, -1);
  return { past, present: h.past[h.past.length - 1], future: [h.present, ...h.future] };
}

export function redo(h: History): History {
  if (!canRedo(h)) return h;
  return { past: [...h.past, h.present], present: h.future[0], future: h.future.slice(1) };
}

/** Clearing is an ordinary undoable step (so it never needs a confirm dialog). No-op when already empty. */
export const clearAll = (h: History): History => (h.present.length === 0 ? h : pushState(h, []));

/* ---------- geometry ---------- */

export function distanceToSegment(px: number, py: number, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / len2));
  return Math.hypot(px - (a.x + t * dx), py - (a.y + t * dy));
}

/** True if the eraser circle (centre, radius) touches the stroke's line. */
export function hitTestStroke(stroke: Stroke, x: number, y: number, radius: number): boolean {
  const reach = radius + stroke.width / 2;
  const pts = stroke.points;
  if (pts.length === 0) return false;
  if (pts.length === 1) return Math.hypot(x - pts[0].x, y - pts[0].y) <= reach;
  for (let i = 1; i < pts.length; i++) {
    if (distanceToSegment(x, y, pts[i - 1], pts[i]) <= reach) return true;
  }
  return false;
}

/** Whole-stroke eraser: returns the strokes not touched. Returns the SAME array when nothing was hit. */
export function eraseAt(strokes: Stroke[], x: number, y: number, radius = DEFAULT_ERASER_RADIUS): Stroke[] {
  const kept = strokes.filter((s) => !hitTestStroke(s, x, y, radius));
  return kept.length === strokes.length ? strokes : kept;
}

export function boundingBox(strokes: Stroke[]): BoundingBox | null {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const s of strokes) {
    const pad = s.width / 2;
    for (const p of s.points) {
      minX = Math.min(minX, p.x - pad);
      minY = Math.min(minY, p.y - pad);
      maxX = Math.max(maxX, p.x + pad);
      maxY = Math.max(maxY, p.y + pad);
    }
  }
  if (!Number.isFinite(minX)) return null;
  return { minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY };
}

/* ---------- serialisation (strokesJson) ---------- */

export interface StrokeDocument {
  strokes: Stroke[];
  /** CSS size of the pad the strokes were drawn on */
  width: number;
  height: number;
}

const round = (n: number, d: number) => {
  const f = 10 ** d;
  return Math.round(n * f) / f;
};

export function serialise(strokes: Stroke[], width: number, height: number): string {
  return JSON.stringify({
    v: 1,
    w: round(width, 1),
    h: round(height, 1),
    strokes: strokes.map((s) => ({
      id: s.id,
      w: round(s.width, 2),
      pts: s.points.map((p) => [round(p.x, 2), round(p.y, 2), round(p.p, 3), Math.round(p.t)]),
    })),
  });
}

const isNum = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);

/** Tolerant parse: anything malformed yields an empty document rather than throwing. */
export function deserialise(json: string | null | undefined): StrokeDocument {
  const empty: StrokeDocument = { strokes: [], width: 0, height: 0 };
  if (!json) return empty;
  try {
    const raw = JSON.parse(json);
    if (!raw || raw.v !== 1 || !Array.isArray(raw.strokes)) return empty;
    const strokes: Stroke[] = [];
    for (const s of raw.strokes) {
      if (!s || !Array.isArray(s.pts) || !isNum(s.w)) continue;
      const points: Point[] = [];
      for (const q of s.pts) {
        if (Array.isArray(q) && q.length >= 4 && q.slice(0, 4).every(isNum)) {
          points.push({ x: q[0], y: q[1], p: q[2], t: q[3] });
        }
      }
      if (points.length) strokes.push({ id: String(s.id ?? newStrokeId()), width: s.w, points });
    }
    return { strokes, width: isNum(raw.w) ? raw.w : 0, height: isNum(raw.h) ? raw.h : 0 };
  } catch {
    return empty;
  }
}

/* ---------- resize, decimation and size limits (RV3 M4, M5) ---------- */

/** Backend rejects a strokesJson above 2 MB; warn well before that. */
export const STROKES_MAX_BYTES = 2_000_000;
export const STROKES_WARN_BYTES = 1_500_000;
/** Raw points closer than this (CSS px) to the previous kept point are dropped while drawing. */
export const MIN_POINT_DISTANCE = 0.75;
/** Ramer-Douglas-Peucker tolerance (CSS px) applied when a stroke ends. */
export const SIMPLIFY_EPSILON = 0.35;

/** True when `next` is far enough from `prev` to be worth keeping (the first point is always kept). */
export function shouldKeepPoint(prev: Point | undefined, next: Point, minDistance = MIN_POINT_DISTANCE): boolean {
  if (!prev) return true;
  return Math.hypot(next.x - prev.x, next.y - prev.y) >= minDistance;
}

/** Ramer-Douglas-Peucker simplification. Keeps first and last points; pressure and time of kept points are untouched. */
export function simplifyPoints(points: Point[], epsilon = SIMPLIFY_EPSILON): Point[] {
  if (points.length <= 2) return points;
  const keep = new Array<boolean>(points.length).fill(false);
  keep[0] = keep[points.length - 1] = true;
  const stack: [number, number][] = [[0, points.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!;
    let worst = -1;
    let at = -1;
    for (let i = a + 1; i < b; i++) {
      const d = distanceToSegment(points[i].x, points[i].y, points[a], points[b]);
      if (d > worst) {
        worst = d;
        at = i;
      }
    }
    if (at >= 0 && worst > epsilon) {
      keep[at] = true;
      stack.push([a, at], [at, b]);
    }
  }
  return points.filter((_, i) => keep[i]);
}

export const simplifyStroke = (s: Stroke, epsilon = SIMPLIFY_EPSILON): Stroke => ({ ...s, points: simplifyPoints(s.points, epsilon) });

/** Uniformly scale positions (not pressure/time, not the pen width) so ink keeps its shape when the pad width changes. */
export function scaleStrokes(strokes: Stroke[], factor: number): Stroke[] {
  if (!Number.isFinite(factor) || factor <= 0 || factor === 1) return strokes;
  return strokes.map((s) => ({ ...s, points: s.points.map((p) => ({ ...p, x: p.x * factor, y: p.y * factor })) }));
}

export function scaleHistory(h: History, factor: number): History {
  if (!Number.isFinite(factor) || factor <= 0 || factor === 1) return h;
  return { past: h.past.map((s) => scaleStrokes(s, factor)), present: scaleStrokes(h.present, factor), future: h.future.map((s) => scaleStrokes(s, factor)) };
}

/** Blank room kept under the lowest ink so the pad keeps growing (and scrolling) while the student writes a long answer. */
export const PAD_ROOM_BELOW_INK = 200;

/** Pad height needed to show all the ink (with a margin), never below `minHeight`. */
export function neededHeight(strokes: Stroke[], minHeight: number, margin = PAD_ROOM_BELOW_INK): number {
  const b = boundingBox(strokes);
  return b ? Math.max(minHeight, Math.ceil(b.maxY + margin)) : minHeight;
}
