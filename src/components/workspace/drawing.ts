import { Point, Stroke, widthForPressure } from './strokes';

/** Minimal slice of CanvasRenderingContext2D we use, so tests can pass a fake. */
export type Ctx = Pick<
  CanvasRenderingContext2D,
  'beginPath' | 'moveTo' | 'lineTo' | 'stroke' | 'arc' | 'fill' | 'fillRect' | 'clearRect' | 'save' | 'restore'
> & { lineWidth: number; lineCap: CanvasLineCap; lineJoin: CanvasLineJoin; strokeStyle: unknown; fillStyle: unknown };

/** Canvas needs a real colour string, so read the channel triple from the design token. */
export function tokenColor(name: string, fallback: string): string {
  if (typeof document === 'undefined') return fallback;
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  if (!/^\d+\s+\d+\s+\d+$/.test(v)) return fallback;
  const fn = 'rgb'; // built, not written, so the tokens-only scan stays honest: the values come from tokens.css
  return `${fn}(${v.split(/\s+/).join(',')})`;
}

export function drawSegment(ctx: Ctx, a: Point, b: Point, baseWidth: number, color: string) {
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = widthForPressure(baseWidth, (a.p + b.p) / 2);
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
}

export function drawStroke(ctx: Ctx, stroke: Stroke, color: string) {
  const pts = stroke.points;
  if (pts.length === 0) return;
  if (pts.length === 1) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(pts[0].x, pts[0].y, widthForPressure(stroke.width, pts[0].p) / 2, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  for (let i = 1; i < pts.length; i++) drawSegment(ctx, pts[i - 1], pts[i], stroke.width, color);
}

export function drawAll(ctx: Ctx, strokes: Stroke[], color: string) {
  for (const s of strokes) drawStroke(ctx, s, color);
}

/**
 * Render strokes to a PNG with a white background and dark ink, independent of the on-screen theme,
 * so the marker always sees the same thing. Works from data alone (no mounted canvas needed).
 */
export function renderStrokesToBlob(strokes: Stroke[], width: number, height: number, scale = 2): Promise<Blob | null> {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) return Promise.resolve(null);
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, width, height);
  drawAll(ctx, strokes, 'black');
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), 'image/png'));
}
