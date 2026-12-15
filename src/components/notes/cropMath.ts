/** The sums behind the crop tool. All rectangles are in the picture's on-screen pixels unless a name says otherwise. */

export interface Point {
  x: number;
  y: number;
}
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface Size {
  w: number;
  h: number;
}

/** Smaller than this on screen is a tap or a slip, not a crop. */
export const MIN_SIDE = 24;
/** The longest side of the stored picture, in pixels. Bigger photos are scaled down. */
export const MAX_EDGE = 1600;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** The rectangle between two points, kept inside the picture whichever way it was dragged. */
export function fromDrag(a: Point, b: Point, bounds: Size): Rect {
  const x1 = clamp(Math.min(a.x, b.x), 0, bounds.w);
  const y1 = clamp(Math.min(a.y, b.y), 0, bounds.h);
  const x2 = clamp(Math.max(a.x, b.x), 0, bounds.w);
  const y2 = clamp(Math.max(a.y, b.y), 0, bounds.h);
  return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
}

export const bigEnough = (r: Rect | null): r is Rect => !!r && r.w >= MIN_SIDE && r.h >= MIN_SIDE;

/** Keyboard: arrows move the rectangle, with resize they grow or shrink it from the bottom right. Never leaves the picture. */
export function nudge(r: Rect, bounds: Size, dx: number, dy: number, resize: boolean): Rect {
  if (resize) {
    return { ...r, w: clamp(r.w + dx, MIN_SIDE, bounds.w - r.x), h: clamp(r.h + dy, MIN_SIDE, bounds.h - r.y) };
  }
  return { ...r, x: clamp(r.x + dx, 0, bounds.w - r.w), y: clamp(r.y + dy, 0, bounds.h - r.h) };
}

/** The whole picture as the starting rectangle, for keyboard users and for "use all of it". */
export const whole = (bounds: Size): Rect => ({ x: 0, y: 0, w: bounds.w, h: bounds.h });

export interface Source {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  /** The size to draw it at */
  ow: number;
  oh: number;
}

/** Maps the on-screen rectangle to pixels of the real picture, and scales the result down to at most MAX_EDGE. */
export function sourceFor(rect: Rect, shown: Size, natural: Size): Source {
  const kx = natural.w / shown.w;
  const ky = natural.h / shown.h;
  const sx = Math.round(rect.x * kx);
  const sy = Math.round(rect.y * ky);
  const sw = Math.max(1, Math.min(natural.w - sx, Math.round(rect.w * kx)));
  const sh = Math.max(1, Math.min(natural.h - sy, Math.round(rect.h * ky)));
  const scale = Math.min(1, MAX_EDGE / Math.max(sw, sh));
  return { sx, sy, sw, sh, ow: Math.max(1, Math.round(sw * scale)), oh: Math.max(1, Math.round(sh * scale)) };
}
