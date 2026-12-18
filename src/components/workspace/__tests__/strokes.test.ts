import { describe, expect, it } from 'vitest';
import {
  MAX_HISTORY, Stroke, boundingBox, canRedo, canUndo, clearAll, deserialise, distanceToSegment, emptyHistory,
  eraseAt, hitTestStroke, newStrokeId, pushState, redo, serialise, setPresent, undo, widthForPressure,
} from '../strokes';
import { splitMath } from '../math';

const pt = (x: number, y: number, p = 0.5, t = 0) => ({ x, y, p, t });
const line = (id: string, ...xy: [number, number][]): Stroke => ({ id, width: 4, points: xy.map(([x, y], i) => pt(x, y, 0.5, i * 10)) });

describe('history', () => {
  it('undo and redo walk back and forward and redo is cleared by a new stroke', () => {
    let h = emptyHistory();
    const a = [line('a', [0, 0], [10, 0])];
    const b = [...a, line('b', [0, 5], [10, 5])];
    h = pushState(h, a);
    h = pushState(h, b);
    expect(canUndo(h)).toBe(true);
    h = undo(h);
    expect(h.present).toEqual(a);
    expect(canRedo(h)).toBe(true);
    h = redo(h);
    expect(h.present).toEqual(b);
    h = undo(undo(h));
    expect(h.present).toEqual([]);
    expect(canUndo(h)).toBe(false);
    expect(undo(h)).toBe(h);
    h = pushState(h, a); // new edit after undo drops the redo stack
    expect(canRedo(h)).toBe(false);
    expect(redo(h)).toBe(h);
  });

  it('setPresent changes the present without adding an undo step', () => {
    let h = pushState(emptyHistory(), [line('a', [0, 0], [1, 1])]);
    h = setPresent(h, []);
    expect(h.past).toHaveLength(1);
    expect(undo(h).present).toEqual([]);
  });

  it('clear is one undoable step and a no-op when empty', () => {
    const empty = emptyHistory();
    expect(clearAll(empty)).toBe(empty);
    const h = clearAll(pushState(empty, [line('a', [0, 0], [1, 1])]));
    expect(h.present).toEqual([]);
    expect(undo(h).present).toHaveLength(1);
  });

  it('keeps at most MAX_HISTORY undo steps', () => {
    let h = emptyHistory();
    for (let i = 0; i < MAX_HISTORY + 20; i++) h = pushState(h, [line(`s${i}`, [0, 0], [i, 1])]);
    expect(h.past).toHaveLength(MAX_HISTORY);
  });

  it('pushState with the same array is ignored', () => {
    const h = emptyHistory();
    expect(pushState(h, h.present)).toBe(h);
  });
});

describe('eraser hit testing', () => {
  it('distanceToSegment handles interior, endpoints and zero-length segments', () => {
    expect(distanceToSegment(5, 3, pt(0, 0), pt(10, 0))).toBe(3);
    expect(distanceToSegment(-4, 3, pt(0, 0), pt(10, 0))).toBe(5);
    expect(distanceToSegment(3, 4, pt(0, 0), pt(0, 0))).toBe(5);
  });

  it('hits within radius plus half the line width and misses beyond', () => {
    const s = line('a', [0, 0], [100, 0]); // width 4 -> reach = r + 2
    expect(hitTestStroke(s, 50, 11, 10)).toBe(true);
    expect(hitTestStroke(s, 50, 12, 10)).toBe(true);
    expect(hitTestStroke(s, 50, 12.5, 10)).toBe(false);
    expect(hitTestStroke(s, 150, 0, 10)).toBe(false);
  });

  it('hits a single-point dot', () => {
    const dot: Stroke = { id: 'd', width: 4, points: [pt(20, 20)] };
    expect(hitTestStroke(dot, 25, 20, 5)).toBe(true);
    expect(hitTestStroke(dot, 40, 20, 5)).toBe(false);
    expect(hitTestStroke({ id: 'e', width: 4, points: [] }, 0, 0, 5)).toBe(false);
  });

  it('eraseAt removes only touched strokes and returns the same array when nothing is hit', () => {
    const a = line('a', [0, 0], [100, 0]);
    const b = line('b', [0, 100], [100, 100]);
    const all = [a, b];
    expect(eraseAt(all, 50, 50, 5)).toBe(all);
    expect(eraseAt(all, 50, 2, 5)).toEqual([b]);
    expect(eraseAt(all, 50, 50, 60)).toEqual([]);
  });
});

describe('boundingBox', () => {
  it('is null with no points and includes half the line width otherwise', () => {
    expect(boundingBox([])).toBeNull();
    expect(boundingBox([{ id: 'x', width: 2, points: [] }])).toBeNull();
    const bb = boundingBox([line('a', [10, 20], [30, 5]), line('b', [-4, 50], [0, 60])])!;
    expect(bb).toMatchObject({ minX: -6, minY: 3, maxX: 32, maxY: 62, width: 38, height: 59 });
  });
});

describe('serialise / deserialise', () => {
  it('round trips strokes, pad size and pressure', () => {
    const strokes = [line('a', [1.234, 2.345], [10, 20]), { id: 'b', width: 3.5, points: [pt(5, 5, 0.731, 1234)] }];
    const doc = deserialise(serialise(strokes, 640.04, 360));
    expect(doc.width).toBeCloseTo(640, 0);
    expect(doc.height).toBe(360);
    expect(doc.strokes).toHaveLength(2);
    expect(doc.strokes[0].id).toBe('a');
    expect(doc.strokes[0].points[0].x).toBeCloseTo(1.23, 2);
    expect(doc.strokes[1].points[0]).toEqual({ x: 5, y: 5, p: 0.731, t: 1234 });
    expect(doc.strokes[1].width).toBe(3.5);
  });

  it('serialising twice is stable (idempotent after rounding)', () => {
    const once = serialise([line('a', [1.111, 2.222], [3, 4])], 100, 50);
    const doc = deserialise(once);
    expect(serialise(doc.strokes, doc.width, doc.height)).toBe(once);
  });

  it('tolerates empty, malformed and wrong-version input', () => {
    for (const bad of [null, undefined, '', 'not json', '{}', '{"v":2,"strokes":[]}', '{"v":1}', '[]']) {
      expect(deserialise(bad as string).strokes).toEqual([]);
    }
  });

  it('drops invalid strokes and points but keeps valid ones', () => {
    const json = JSON.stringify({ v: 1, w: 10, h: 10, strokes: [{ id: 'ok', w: 2, pts: [[1, 2, 0.5, 0], ['x'], [3, 4, 0.5, 1]] }, { id: 'no', w: 'wide', pts: [] }, { id: 'empty', w: 2, pts: [] }, null] });
    const doc = deserialise(json);
    expect(doc.strokes).toHaveLength(1);
    expect(doc.strokes[0].points).toHaveLength(2);
  });
});

describe('misc', () => {
  it('widthForPressure scales 0.5x..1.5x and treats unknown pressure as half', () => {
    expect(widthForPressure(4, 1)).toBe(6);
    expect(widthForPressure(4, 0.5)).toBe(4);
    expect(widthForPressure(4, 0)).toBe(4);
    expect(widthForPressure(4, 5)).toBe(6);
    expect(widthForPressure(4, 0.1)).toBeLessThan(widthForPressure(4, 0.9));
  });
  it('newStrokeId is unique', () => {
    expect(new Set(Array.from({ length: 50 }, newStrokeId)).size).toBe(50);
  });
});

describe('splitMath', () => {
  it('splits inline and display maths and keeps escaped dollars as text', () => {
    expect(splitMath('Find $x^2$ when $$y=1$$ and costs \\$5')).toEqual([
      { type: 'text', value: 'Find ' },
      { type: 'math', value: 'x^2', display: false },
      { type: 'text', value: ' when ' },
      { type: 'math', value: 'y=1', display: true },
      { type: 'text', value: ' and costs $5' },
    ]);
  });
  it('leaves an unbalanced dollar as text', () => {
    expect(splitMath('it costs $5 today')).toEqual([{ type: 'text', value: 'it costs $5 today' }]);
    expect(splitMath('')).toEqual([]);
  });
});
