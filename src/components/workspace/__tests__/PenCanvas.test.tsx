// @vitest-environment jsdom
import { createRef } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import PenCanvas, { PenCanvasHandle, PenChange } from '../PenCanvas';
import { deserialise, serialise } from '../strokes';

class FakePointerEvent extends MouseEvent {
  pointerId: number;
  pointerType: string;
  pressure: number;
  constructor(type: string, init: Record<string, unknown> = {}) {
    super(type, init as MouseEventInit);
    this.pointerId = (init.pointerId as number) ?? 1;
    this.pointerType = (init.pointerType as string) ?? 'mouse';
    this.pressure = (init.pressure as number) ?? 0;
  }
}

const ctx = {
  beginPath: vi.fn(), moveTo: vi.fn(), lineTo: vi.fn(), stroke: vi.fn(), arc: vi.fn(), fill: vi.fn(),
  fillRect: vi.fn(), clearRect: vi.fn(), save: vi.fn(), restore: vi.fn(), setTransform: vi.fn(),
  lineWidth: 0, lineCap: 'butt', lineJoin: 'miter', strokeStyle: '', fillStyle: '',
};

beforeAll(() => {
  (window as unknown as { PointerEvent: unknown }).PointerEvent = FakePointerEvent;
  HTMLCanvasElement.prototype.getContext = vi.fn(() => ctx) as never;
  HTMLCanvasElement.prototype.toBlob = function (cb: BlobCallback) {
    cb(new Blob(['png'], { type: 'image/png' }));
  };
});
beforeEach(() => {
  Object.values(ctx).forEach((f) => typeof f === 'function' && (f as ReturnType<typeof vi.fn>).mockClear());
  window.scrollBy = vi.fn() as never;
});
afterEach(cleanup);

const canvas = () => screen.getByTestId('pen-canvas') as HTMLCanvasElement;
const ev = (pointerType: string, x: number, y: number, extra: Record<string, unknown> = {}) => ({
  pointerType, pointerId: 1, clientX: x, clientY: y, pressure: pointerType === 'mouse' ? 0.5 : 0.7, button: 0, buttons: 1, ...extra,
});
function drag(type: string, pts: [number, number][], extra: Record<string, unknown> = {}) {
  const c = canvas();
  fireEvent.pointerDown(c, ev(type, ...pts[0], extra));
  pts.slice(1).forEach(([x, y]) => fireEvent.pointerMove(c, ev(type, x, y, extra)));
  fireEvent.pointerUp(c, ev(type, ...pts[pts.length - 1], extra));
}
function setup() {
  const changes: PenChange[] = [];
  const ref = createRef<PenCanvasHandle>();
  render(<PenCanvas ref={ref} onChange={(c) => changes.push(c)} height={300} />);
  return { changes, ref, last: () => changes[changes.length - 1] };
}
const penOnlyBtn = () => screen.getByRole('button', { name: 'Pen only' });

describe('PenCanvas', () => {
  it('captures a pen stroke as data with position, pressure and time', () => {
    const { changes, last } = setup();
    drag('pen', [[10, 20], [30, 60], [50, 60]]);
    expect(changes).toHaveLength(1);
    const s = last().strokes[0];
    expect(s.points.map((p) => [p.x, p.y])).toEqual([[10, 20], [30, 60], [50, 60]]);
    expect(s.points[0].p).toBe(0.7);
    expect(typeof s.points[0].t).toBe('number');
    expect(ctx.stroke).toHaveBeenCalled(); // drawn live
    expect(deserialise(last().strokesJson).strokes).toHaveLength(1);
    expect(last().height).toBe(300);
  });

  it('turns pen-only ON automatically when a pen is seen, then ignores touch and mouse for drawing', () => {
    const { changes } = setup();
    expect(penOnlyBtn().getAttribute('aria-pressed')).toBe('false');
    fireEvent.pointerMove(canvas(), ev('pen', 5, 5)); // hover
    expect(penOnlyBtn().getAttribute('aria-pressed')).toBe('true');
    expect(canvas().getAttribute('data-pen-only')).toBe('true');
    drag('touch', [[1, 1], [20, 20]]);
    drag('mouse', [[1, 1], [20, 20]]);
    expect(changes).toHaveLength(0);
    drag('pen', [[1, 1], [20, 20]]);
    expect(changes).toHaveLength(1);
  });

  it('a finger scrolls the page instead of drawing in pen-only mode', () => {
    const { changes } = setup();
    fireEvent.click(penOnlyBtn());
    const c = canvas();
    fireEvent.pointerDown(c, ev('touch', 50, 200));
    fireEvent.pointerMove(c, ev('touch', 50, 150));
    fireEvent.pointerUp(c, ev('touch', 50, 150));
    expect(changes).toHaveLength(0);
    expect(window.scrollBy).toHaveBeenCalledWith(0, 50);
  });

  it('touch-action stays none so a stylus writes instead of panning', () => {
    setup();
    expect(canvas().style.touchAction).toBe('none');
    fireEvent.click(penOnlyBtn());
    expect(canvas().style.touchAction).toBe('none');
  });

  it('with pen-only off, touch and mouse both draw', () => {
    const { changes } = setup();
    drag('touch', [[1, 1], [20, 20]]);
    drag('mouse', [[5, 5], [25, 25]]);
    expect(changes).toHaveLength(2);
    expect(changes[1].strokes).toHaveLength(2);
  });

  it('respects a manual toggle: a pen does not switch pen-only back on', () => {
    setup();
    fireEvent.click(penOnlyBtn()); // on
    fireEvent.click(penOnlyBtn()); // off, by the user
    fireEvent.pointerMove(canvas(), ev('pen', 5, 5));
    expect(penOnlyBtn().getAttribute('aria-pressed')).toBe('false');
  });

  it('ignores a second pointer while one is drawing (palm while writing)', () => {
    const { changes, last } = setup();
    const c = canvas();
    fireEvent.pointerDown(c, ev('pen', 10, 10));
    fireEvent.pointerDown(c, ev('touch', 90, 90, { pointerId: 2 }));
    fireEvent.pointerMove(c, ev('touch', 95, 95, { pointerId: 2 }));
    fireEvent.pointerUp(c, ev('touch', 95, 95, { pointerId: 2 }));
    fireEvent.pointerMove(c, ev('pen', 30, 30));
    fireEvent.pointerUp(c, ev('pen', 30, 30));
    expect(changes).toHaveLength(1);
    expect(last().strokes[0].points).toHaveLength(2);
  });

  it('eraser removes the stroke it touches, and undo/redo bring it back', () => {
    const { last } = setup();
    drag('pen', [[0, 100], [200, 100]]);
    drag('pen', [[0, 200], [200, 200]]);
    fireEvent.click(screen.getByRole('button', { name: 'Eraser' }));
    drag('pen', [[100, 95], [100, 105]]);
    expect(last().strokes).toHaveLength(1);
    expect(last().strokes[0].points[0].y).toBe(200);
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(last().strokes).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: 'Redo' }));
    expect(last().strokes).toHaveLength(1);
  });

  it('one erase drag across two strokes is a single undo step', () => {
    const { last } = setup();
    drag('pen', [[100, 0], [100, 50]]);
    drag('pen', [[100, 150], [100, 250]]);
    fireEvent.click(screen.getByRole('button', { name: 'Eraser' }));
    drag('pen', [[100, 25], [100, 200]]);
    expect(last().strokes).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(last().strokes).toHaveLength(2);
  });

  it('undo and redo are disabled when there is nothing to do; clear is undoable', () => {
    const { last } = setup();
    const undoBtn = screen.getByRole('button', { name: 'Undo' }) as HTMLButtonElement;
    expect(undoBtn.disabled).toBe(true);
    expect((screen.getByRole('button', { name: 'Redo' }) as HTMLButtonElement).disabled).toBe(true);
    drag('pen', [[1, 1], [9, 9]]);
    expect(undoBtn.disabled).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: /Clear the pad/ }));
    expect(last().strokes).toHaveLength(0);
    fireEvent.click(undoBtn);
    expect(last().strokes).toHaveLength(1);
  });

  it('Ctrl+Z undoes from the keyboard', () => {
    const { last } = setup();
    drag('pen', [[1, 1], [9, 9]]);
    fireEvent.keyDown(canvas(), { key: 'z', ctrlKey: true });
    expect(last().strokes).toHaveLength(0);
  });

  it('the pen eraser button erases even with the pen tool selected', () => {
    const { last } = setup();
    drag('pen', [[0, 100], [200, 100]]);
    drag('pen', [[100, 95], [100, 105]], { buttons: 33 });
    expect(last().strokes).toHaveLength(0);
  });

  it('scales the backing store by devicePixelRatio', () => {
    Object.defineProperty(window, 'devicePixelRatio', { value: 2, configurable: true });
    setup();
    expect(canvas().width).toBe(1280);
    expect(canvas().height).toBe(600);
    expect(canvas().style.height).toBe('300px');
    expect(ctx.setTransform).toHaveBeenCalledWith(2, 0, 0, 2, 0, 0);
    Object.defineProperty(window, 'devicePixelRatio', { value: 1, configurable: true });
  });

  it('restores strokes from strokesJson without reporting a change, and redraws them', () => {
    const json = serialise([{ id: 'a', width: 3, points: [{ x: 1, y: 1, p: 0.5, t: 0 }, { x: 5, y: 5, p: 0.5, t: 1 }] }], 640, 300);
    const onChange = vi.fn();
    render(<PenCanvas initialStrokesJson={json} onChange={onChange} />);
    expect(onChange).not.toHaveBeenCalled();
    expect(ctx.stroke).toHaveBeenCalled();
    expect((screen.getByRole('button', { name: 'Clear the pad (you can undo)' }) as HTMLButtonElement).disabled).toBe(false);
  });

  it('exports a PNG blob of the pad', async () => {
    const { ref } = setup();
    drag('pen', [[1, 1], [9, 9]]);
    const blob = await ref.current!.exportPng();
    expect(blob?.type).toBe('image/png');
    expect(ctx.fillRect).toHaveBeenCalled(); // white background
  });

  it('survives a missing 2d context', () => {
    HTMLCanvasElement.prototype.getContext = vi.fn(() => null) as never;
    const { changes } = setup();
    drag('pen', [[1, 1], [9, 9]]);
    expect(changes).toHaveLength(1);
    HTMLCanvasElement.prototype.getContext = vi.fn(() => ctx) as never;
  });
});

describe('M3 palm rejection and pen priority (pen-only mode)', () => {
  const pe = (type: string, id: number, x: number, y: number, extra: Record<string, unknown> = {}) => ({ pointerType: type, pointerId: id, clientX: x, clientY: y, pressure: 0.5, button: 0, buttons: 1, ...extra });
  const turnPenOnly = () => fireEvent.pointerMove(canvas(), pe('pen', 9, 1, 1, { buttons: 0 }));

  it('a pen stroke still starts while a palm (touch) is down and moving', () => {
    const { changes } = setup();
    turnPenOnly();
    const c = canvas();
    fireEvent.pointerDown(c, pe('touch', 5, 100, 100, { width: 80, height: 80 })); // big contact = palm
    fireEvent.pointerMove(c, pe('touch', 5, 100, 140));
    fireEvent.pointerDown(c, pe('pen', 1, 10, 10));
    fireEvent.pointerMove(c, pe('pen', 1, 60, 40));
    fireEvent.pointerUp(c, pe('pen', 1, 60, 40));
    expect(changes).toHaveLength(1);
    expect(window.scrollBy).not.toHaveBeenCalled(); // the palm never scrolled the page
  });

  it('a touch that lands right after pen use is a resting hand: no stroke and no scroll', () => {
    setup();
    turnPenOnly();
    const c = canvas();
    fireEvent.pointerDown(c, pe('touch', 5, 100, 100));
    fireEvent.pointerMove(c, pe('touch', 5, 100, 160));
    expect(window.scrollBy).not.toHaveBeenCalled();
  });

  it('a pen taking over cancels a scroll that a finger had started', () => {
    setup();
    const c = canvas();
    fireEvent.pointerMove(c, pe('mouse', 1, 1, 1, { buttons: 0 }));
    // enter pen-only through the toggle, then a plain finger scrolls
    fireEvent.click(penOnlyBtn());
    fireEvent.pointerDown(c, pe('touch', 5, 100, 100, { timeStamp: 99999 }));
    fireEvent.pointerMove(c, pe('touch', 5, 100, 80));
    expect(window.scrollBy).toHaveBeenCalledTimes(1);
    fireEvent.pointerDown(c, pe('pen', 1, 10, 10));
    fireEvent.pointerMove(c, pe('touch', 5, 100, 20));
    expect(window.scrollBy).toHaveBeenCalledTimes(1); // no more scrolling once the pen is down
  });
});

describe('M4/M5 resize scaling and decimation', () => {
  let width = 600;
  const orig = HTMLElement.prototype.getBoundingClientRect;
  beforeEach(() => {
    HTMLElement.prototype.getBoundingClientRect = function () {
      return { width, height: 100, top: 0, left: 0, right: width, bottom: 100, x: 0, y: 0, toJSON: () => ({}) } as DOMRect;
    };
  });
  afterEach(() => {
    HTMLElement.prototype.getBoundingClientRect = orig;
    width = 600;
  });

  it('strokes are rescaled when the pad gets narrower, and that is not reported as an edit', () => {
    const json = serialise([{ id: 'a', width: 3, points: [{ x: 300, y: 100, p: 0.5, t: 0 }, { x: 600, y: 200, p: 0.5, t: 1 }] }], 600, 300);
    const onChange = vi.fn();
    const ref = createRef<PenCanvasHandle>();
    render(<PenCanvas ref={ref} initialStrokesJson={json} onChange={onChange} height={300} />);
    expect(ref.current!.getStrokes()[0].points[1].x).toBeCloseTo(600, 3);
    width = 300; // rotated phone
    act(() => {
      window.dispatchEvent(new Event('resize'));
    });
    const pts = ref.current!.getStrokes()[0].points;
    expect(pts[0].x).toBeCloseTo(150, 3);
    expect(pts[1].x).toBeCloseTo(300, 3);
    expect(pts[1].y).toBeCloseTo(100, 3);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('ink saved on a wider pad is brought into the narrower pad when opened', () => {
    width = 340;
    const json = serialise([{ id: 'a', width: 3, points: [{ x: 1000, y: 100, p: 0.5, t: 0 }, { x: 1000, y: 200, p: 0.5, t: 1 }] }], 1000, 360);
    const ref = createRef<PenCanvasHandle>();
    render(<PenCanvas ref={ref} initialStrokesJson={json} height={300} />);
    expect(ref.current!.getStrokes()[0].points[0].x).toBeCloseTo(340, 3);
  });

  it('sub-pixel jitter is dropped while drawing and the stroke is simplified on release', () => {
    const { last } = setup();
    const c = canvas();
    const e = (x: number, y: number) => ev('pen', x, y);
    fireEvent.pointerDown(c, e(10, 10));
    for (let i = 1; i <= 100; i++) fireEvent.pointerMove(c, e(10 + i * 0.1, 10 + (i % 2) * 0.2)); // 100 tiny moves
    fireEvent.pointerMove(c, e(200, 10));
    fireEvent.pointerUp(c, e(200, 10));
    expect(last().strokes[0].points.length).toBeLessThanOrEqual(4);
  });
});
