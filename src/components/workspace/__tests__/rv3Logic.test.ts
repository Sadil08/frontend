import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import {
  MIN_POINT_DISTANCE, Point, Stroke, boundingBox, deserialise, emptyHistory, neededHeight, scaleHistory, scaleStrokes,
  serialise, shouldKeepPoint, simplifyPoints, STROKES_MAX_BYTES, STROKES_WARN_BYTES,
} from '../strokes';
import { splitMath } from '../math';

const pt = (x: number, y: number, p = 0.5, t = 0): Point => ({ x, y, p, t });
const stroke = (points: Point[]): Stroke => ({ id: 's', width: 3, points });

describe('M4 scaling when the pad width changes', () => {
  it('scales positions uniformly and leaves pressure, time and pen width alone', () => {
    const [s] = scaleStrokes([stroke([pt(100, 50, 0.7, 12), pt(200, 80, 0.4, 20)])], 0.5);
    expect(s.points.map((p) => [p.x, p.y, p.p, p.t])).toEqual([[50, 25, 0.7, 12], [100, 40, 0.4, 20]]);
    expect(s.width).toBe(3);
  });
  it('returns the same array for a factor of 1 or an invalid factor', () => {
    const a = [stroke([pt(1, 1)])];
    expect(scaleStrokes(a, 1)).toBe(a);
    expect(scaleStrokes(a, 0)).toBe(a);
    expect(scaleStrokes(a, NaN)).toBe(a);
  });
  it('scales undo and redo states too, so undo after a rotation does not jump', () => {
    const h = { past: [[stroke([pt(10, 10)])]], present: [stroke([pt(20, 20)])], future: [[stroke([pt(40, 40)])]] };
    const out = scaleHistory(h, 2);
    expect(out.past[0][0].points[0].x).toBe(20);
    expect(out.present[0].points[0].x).toBe(40);
    expect(out.future[0][0].points[0].x).toBe(80);
  });
  it('round-trips through serialise at the new width', () => {
    const doc = deserialise(serialise(scaleStrokes([stroke([pt(1000, 300)])], 0.34), 340, 360));
    expect(doc.width).toBe(340);
    expect(doc.strokes[0].points[0].x).toBeCloseTo(340, 1);
  });
  it('grows the pad so scaled-up ink is not cut off', () => {
    expect(neededHeight([stroke([pt(10, 100)])], 360)).toBe(360);
    expect(neededHeight([stroke([pt(10, 900)])], 360)).toBeGreaterThan(900);
    expect(neededHeight([], 360)).toBe(360);
  });
});

describe('M5 point decimation and size limits', () => {
  it('drops points that are closer than the minimum distance', () => {
    expect(shouldKeepPoint(undefined, pt(0, 0))).toBe(true);
    expect(shouldKeepPoint(pt(0, 0), pt(0.3, 0.3))).toBe(false);
    expect(shouldKeepPoint(pt(0, 0), pt(MIN_POINT_DISTANCE, 0))).toBe(true);
  });
  it('simplifies a straight line to its end points but keeps corners', () => {
    const line = Array.from({ length: 50 }, (_, i) => pt(i, i));
    expect(simplifyPoints(line)).toHaveLength(2);
    const corner = [...Array.from({ length: 20 }, (_, i) => pt(i, 0)), ...Array.from({ length: 20 }, (_, i) => pt(19, i + 1))];
    const out = simplifyPoints(corner);
    expect(out.length).toBeLessThanOrEqual(3);
    expect(out.some((p) => p.x === 19 && p.y === 0)).toBe(true);
    expect(out[0]).toBe(corner[0]);
    expect(out[out.length - 1]).toBe(corner[corner.length - 1]);
  });
  it('keeps pressure of the kept points and does not touch short strokes', () => {
    const two = [pt(0, 0, 0.9, 1), pt(5, 5, 0.1, 2)];
    expect(simplifyPoints(two)).toBe(two);
  });
  it('a dense 240 Hz scribble stays far below the 2 MB server limit after decimation', () => {
    const raw = Array.from({ length: 20000 }, (_, i) => pt(100 + Math.cos(i / 40) * 80 + (i % 2) * 0.2, 100 + Math.sin(i / 40) * 80, 0.5, i * 4));
    const kept: Point[] = [];
    for (const p of raw) if (shouldKeepPoint(kept[kept.length - 1], p)) kept.push(p);
    const json = serialise([stroke(simplifyPoints(kept))], 600, 360);
    expect(json.length).toBeLessThan(serialise([stroke(raw)], 600, 360).length / 5);
    expect(STROKES_WARN_BYTES).toBeLessThan(STROKES_MAX_BYTES);
  });
  it('boundingBox still works on simplified strokes', () => {
    expect(boundingBox([stroke(simplifyPoints([pt(0, 0), pt(10, 10)]))])).not.toBeNull();
    expect(emptyHistory().present).toEqual([]);
  });
});

describe('M11 math without regex lookbehind (Safari < 16.4)', () => {
  it('no source file ships a lookbehind assertion', () => {
    const bad: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const f = join(dir, name);
        if (statSync(f).isDirectory()) {
          if (name !== '__tests__') walk(f);
        } else if (/\.(ts|tsx)$/.test(name) && !/\.test\./.test(name)) {
          const code = readFileSync(f, 'utf8').split('\n').filter((l) => !l.trim().startsWith('//') && !l.trim().startsWith('*') && !l.trim().startsWith('/*'));
          if (code.some((l) => /\(\?<[!=]/.test(l))) bad.push(f);
        }
      }
    };
    walk(join(process.cwd(), 'src'));
    expect(bad).toEqual([]);
  });
  it('keeps the old behaviour for escaped dollars, inline and display maths', () => {
    expect(splitMath('a \\$5 and $x$')).toEqual([
      { type: 'text', value: 'a $5 and ' },
      { type: 'math', value: 'x', display: false },
    ]);
    expect(splitMath('$$y=1$$')).toEqual([{ type: 'math', value: 'y=1', display: true }]);
    expect(splitMath('$a$ and $b$')).toHaveLength(3);
  });
  it('treats prices as text (L5)', () => {
    expect(splitMath('It costs $5 and $10 today')).toEqual([{ type: 'text', value: 'It costs $5 and $10 today' }]);
    expect(splitMath('$x^2$5')).toEqual([{ type: 'text', value: '$x^2$5' }]);
  });
  it('does not let single-dollar maths span lines', () => {
    expect(splitMath('$a\nb$')).toEqual([{ type: 'text', value: '$a\nb$' }]);
  });
});

describe('pad room', () => {
  it('keeps a generous blank band under the lowest ink', () => {
    expect(neededHeight([stroke([pt(10, 500)])], 360)).toBeGreaterThanOrEqual(700);
  });
});
