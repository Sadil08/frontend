import { describe, expect, it } from 'vitest';
import { MAX_EDGE, MIN_SIDE, bigEnough, fromDrag, nudge, sourceFor, whole } from '../cropMath';

const B = { w: 400, h: 300 };

describe('the rectangle a drag makes', () => {
  it('is the same whichever corner it starts from', () => {
    const r = fromDrag({ x: 100, y: 50 }, { x: 40, y: 20 }, B);
    expect(r).toEqual({ x: 40, y: 20, w: 60, h: 30 });
    expect(fromDrag({ x: 40, y: 20 }, { x: 100, y: 50 }, B)).toEqual(r);
  });
  it('is kept inside the picture', () => {
    expect(fromDrag({ x: 350, y: 250 }, { x: 999, y: 999 }, B)).toEqual({ x: 350, y: 250, w: 50, h: 50 });
    expect(fromDrag({ x: 10, y: 10 }, { x: -50, y: -50 }, B)).toEqual({ x: 0, y: 0, w: 10, h: 10 });
  });
  it('counts as a crop only when both sides are big enough', () => {
    expect(bigEnough(null)).toBe(false);
    expect(bigEnough({ x: 0, y: 0, w: MIN_SIDE - 1, h: 100 })).toBe(false);
    expect(bigEnough({ x: 0, y: 0, w: MIN_SIDE, h: MIN_SIDE })).toBe(true);
  });
});

describe('moving and resizing with the keyboard', () => {
  const r = { x: 100, y: 100, w: 100, h: 80 };
  it('moves without leaving the picture', () => {
    expect(nudge(r, B, 10, -10, false)).toEqual({ x: 110, y: 90, w: 100, h: 80 });
    expect(nudge(r, B, 500, 500, false)).toEqual({ x: 300, y: 220, w: 100, h: 80 });
    expect(nudge(r, B, -500, -500, false)).toEqual({ x: 0, y: 0, w: 100, h: 80 });
  });
  it('resizes from the bottom right, never smaller than the minimum or past the edge', () => {
    expect(nudge(r, B, 10, 10, true)).toEqual({ x: 100, y: 100, w: 110, h: 90 });
    expect(nudge(r, B, -500, -500, true)).toEqual({ x: 100, y: 100, w: MIN_SIDE, h: MIN_SIDE });
    expect(nudge(r, B, 500, 500, true)).toEqual({ x: 100, y: 100, w: 300, h: 200 });
  });
  it('can start from the whole picture', () => {
    expect(whole(B)).toEqual({ x: 0, y: 0, w: 400, h: 300 });
  });
});

describe('from the screen to the real picture', () => {
  it('maps to the real pixels', () => {
    const s = sourceFor({ x: 100, y: 50, w: 200, h: 100 }, { w: 400, h: 300 }, { w: 800, h: 600 });
    expect(s).toMatchObject({ sx: 200, sy: 100, sw: 400, sh: 200, ow: 400, oh: 200 });
  });
  it('scales a big photo down to the longest allowed side, keeping its shape', () => {
    const s = sourceFor({ x: 0, y: 0, w: 400, h: 300 }, { w: 400, h: 300 }, { w: 4000, h: 3000 });
    expect(Math.max(s.ow, s.oh)).toBe(MAX_EDGE);
    expect(s.ow / s.oh).toBeCloseTo(4 / 3, 2);
  });
  it('never reads past the edge of the picture', () => {
    const s = sourceFor({ x: 390, y: 290, w: 10, h: 10 }, { w: 400, h: 300 }, { w: 1000, h: 750 });
    expect(s.sx + s.sw).toBeLessThanOrEqual(1000);
    expect(s.sy + s.sh).toBeLessThanOrEqual(750);
    expect(s.sw).toBeGreaterThan(0);
  });
});
