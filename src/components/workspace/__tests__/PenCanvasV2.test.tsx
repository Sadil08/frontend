// @vitest-environment jsdom
import { createRef } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import PenCanvas, { PadUiState, PenCanvasHandle, PenChange } from '../PenCanvas';
import { drawAll } from '../drawing';

class FakePointerEvent extends MouseEvent {
  pointerId: number;
  pointerType: string;
  pressure: number;
  width: number;
  height: number;
  constructor(type: string, init: Record<string, unknown> = {}) {
    super(type, init as MouseEventInit);
    this.pointerId = (init.pointerId as number) ?? 1;
    this.pointerType = (init.pointerType as string) ?? 'mouse';
    this.pressure = (init.pressure as number) ?? 0;
    this.width = (init.width as number) ?? 1;
    this.height = (init.height as number) ?? 1;
  }
}

/** A canvas context that remembers every colour it was given, in order. */
const styles: { stroke: unknown[]; fill: unknown[] } = { stroke: [], fill: [] };
const ctx = {
  beginPath: vi.fn(), moveTo: vi.fn(), lineTo: vi.fn(), stroke: vi.fn(), arc: vi.fn(), fill: vi.fn(),
  fillRect: vi.fn(), clearRect: vi.fn(), save: vi.fn(), restore: vi.fn(), setTransform: vi.fn(),
  lineWidth: 0, lineCap: 'butt', lineJoin: 'miter',
  set strokeStyle(v: unknown) { styles.stroke.push(v); },
  get strokeStyle() { return styles.stroke[styles.stroke.length - 1]; },
  set fillStyle(v: unknown) { styles.fill.push(v); },
  get fillStyle() { return styles.fill[styles.fill.length - 1]; },
};

beforeAll(() => {
  (window as unknown as { PointerEvent: unknown }).PointerEvent = FakePointerEvent;
  HTMLCanvasElement.prototype.getContext = vi.fn(() => ctx) as never;
  HTMLCanvasElement.prototype.toBlob = function (cb: BlobCallback) {
    cb(new Blob(['png'], { type: 'image/png' }));
  };
});
beforeEach(() => {
  styles.stroke = [];
  styles.fill = [];
  window.scrollBy = vi.fn() as never;
  document.documentElement.removeAttribute('data-theme');
  document.documentElement.style.removeProperty('--c-student-ink');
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
const setTheme = async (theme: 'day' | 'night', ink: string) => {
  await act(async () => {
    document.documentElement.style.setProperty('--c-student-ink', ink);
    document.documentElement.setAttribute('data-theme', theme);
    await Promise.resolve();
  });
};

describe('PenCanvas in the v2 workspace', () => {
  it('a repaint in the middle of a stroke keeps the stroke on screen', async () => {
    render(<PenCanvas height={300} />);
    const c = canvas();
    fireEvent.pointerDown(c, ev('pen', 10, 10));
    fireEvent.pointerMove(c, ev('pen', 40, 30));
    fireEvent.pointerMove(c, ev('pen', 80, 20));
    ctx.lineTo.mockClear();
    // anything that repaints the pad (here the theme flips) must not wipe the stroke being written
    await act(async () => {
      document.documentElement.setAttribute('data-theme', 'night');
      await Promise.resolve();
    });
    expect(ctx.lineTo).toHaveBeenCalled();
    fireEvent.pointerMove(c, ev('pen', 120, 40));
    fireEvent.pointerUp(c, ev('pen', 120, 40));
  });

  it('the pad is not resized while the pen is down, only after it lifts', () => {
    const { rerender } = render(<PenCanvas height={300} />);
    const c = canvas();
    fireEvent.pointerDown(c, ev('pen', 10, 10));
    fireEvent.pointerMove(c, ev('pen', 40, 30));
    rerender(<PenCanvas height={340} />);
    expect(canvas().getAttribute('height')).toBe('300');
    fireEvent.pointerMove(c, ev('pen', 80, 20));
    fireEvent.pointerUp(c, ev('pen', 80, 20));
    expect(canvas().getAttribute('height')).toBe('340');
  });

  it('a pen stroke that never got its end does not block the next one', () => {
    const onChange = vi.fn();
    render(<PenCanvas height={300} onChange={onChange} />);
    const c = canvas();
    fireEvent.pointerDown(c, ev('pen', 10, 10, { pointerId: 1 }));
    fireEvent.pointerMove(c, ev('pen', 40, 30, { pointerId: 1 }));
    // no pointerup for pointer 1 (the browser lost it); the pen comes down again as pointer 2
    fireEvent.pointerDown(c, ev('pen', 100, 100, { pointerId: 2 }));
    fireEvent.pointerMove(c, ev('pen', 140, 130, { pointerId: 2 }));
    fireEvent.pointerUp(c, ev('pen', 140, 130, { pointerId: 2 }));
    const last = onChange.mock.calls[onChange.mock.calls.length - 1][0] as PenChange;
    expect(last.strokes.length).toBe(2);
  });

  it('the browser is told not to start its own touch gestures on the pad', () => {
    render(<PenCanvas height={300} />);
    const t = new Event('touchmove', { bubbles: true, cancelable: true });
    canvas().dispatchEvent(t);
    expect(t.defaultPrevented).toBe(true);
  });

  it('draws with the student-ink token and repaints in the new colour when the theme switches', async () => {
    document.documentElement.style.setProperty('--c-student-ink', '31 58 138');
    document.documentElement.setAttribute('data-theme', 'day');
    render(<PenCanvas toolbar={false} inkToken="--c-student-ink" height={300} />);
    drag('pen', [[10, 20], [30, 60], [50, 60]]);
    expect(styles.stroke[styles.stroke.length - 1]).toBe('rgb(31,58,138)');
    styles.stroke = [];
    await setTheme('night', '187 208 255');
    expect(styles.stroke.length).toBeGreaterThan(0); // the stored stroke was painted again
    expect(new Set(styles.stroke)).toEqual(new Set(['rgb(187,208,255)']));
    styles.stroke = [];
    await setTheme('day', '31 58 138');
    expect(new Set(styles.stroke)).toEqual(new Set(['rgb(31,58,138)']));
  });

  it('stroke storage stays colour-free and identical in both themes', async () => {
    const changes: PenChange[] = [];
    document.documentElement.style.setProperty('--c-student-ink', '187 208 255');
    document.documentElement.setAttribute('data-theme', 'night');
    render(<PenCanvas toolbar={false} inkToken="--c-student-ink" height={300} onChange={(c) => changes.push(c)} />);
    drag('pen', [[10, 20], [30, 60], [50, 60]]);
    const night = changes[changes.length - 1].strokesJson;
    expect(night).not.toMatch(/rgb|#|colou?r|"ink|fill|style/i);
    const doc = JSON.parse(night);
    expect(Object.keys(doc).sort()).toEqual(['h', 'strokes', 'v', 'w']);
    expect(Object.keys(doc.strokes[0]).sort()).toEqual(['id', 'pts', 'w']); // geometry only
    expect(doc.strokes[0].pts[0]).toHaveLength(4); // x, y, pressure, time
    expect(doc.strokes[0].pts.flat().every((n: unknown) => typeof n === 'number')).toBe(true);
  });

  it('the PNG sent for marking is dark ink on a white page in Night too', async () => {
    const ref = createRef<PenCanvasHandle>();
    document.documentElement.style.setProperty('--c-student-ink', '187 208 255'); // pale chalk-blue on screen
    document.documentElement.setAttribute('data-theme', 'night');
    render(<PenCanvas ref={ref} toolbar={false} inkToken="--c-student-ink" height={300} />);
    drag('pen', [[10, 20], [30, 60], [50, 60]]);
    styles.stroke = [];
    styles.fill = [];
    const blob = await ref.current!.exportPng();
    expect(blob?.type).toBe('image/png');
    expect(styles.fill[0]).toBe('white'); // page
    expect(ctx.fillRect).toHaveBeenCalled();
    expect(new Set(styles.stroke)).toEqual(new Set(['black'])); // ink: never the on-screen chalk colour
  });

  it('drawAll with an explicit colour (the export path) ignores the theme entirely', () => {
    const calls: unknown[] = [];
    const fake = { ...ctx, lineWidth: 0, lineCap: 'butt', lineJoin: 'miter', fillStyle: '', set strokeStyle(v: unknown) { calls.push(v); } } as never;
    drawAll(fake, [{ id: 'a', width: 3, points: [{ x: 0, y: 0, p: 0.5, t: 0 }, { x: 5, y: 5, p: 0.5, t: 1 }] }], 'black');
    expect(calls).toEqual(['black']);
  });

  it('has no built-in toolbar when the parent draws its own, and exposes undo, redo, clear and the tool through the handle', () => {
    const ref = createRef<PenCanvasHandle>();
    const states: PadUiState[] = [];
    render(<PenCanvas ref={ref} toolbar={false} height={300} penOnly={false} onUiState={(s) => states.push(s)} />);
    expect(screen.queryByRole('button', { name: 'Pen only' })).toBeNull();
    expect(screen.queryByRole('toolbar')).toBeNull();
    drag('pen', [[10, 20], [30, 60]]);
    expect(states[states.length - 1]).toMatchObject({ canUndo: true, hasInk: true, tool: 'pen', penSeen: true });
    act(() => ref.current!.undo());
    expect(states[states.length - 1]).toMatchObject({ canUndo: false, canRedo: true, hasInk: false });
    act(() => ref.current!.redo());
    expect(states[states.length - 1].hasInk).toBe(true);
    act(() => ref.current!.setTool('eraser'));
    expect(states[states.length - 1].tool).toBe('eraser');
    act(() => ref.current!.clear());
    expect(states[states.length - 1].hasInk).toBe(false);
    expect(ref.current!.getStrokes()).toHaveLength(0);
  });

  it('pen only (controlled): touch scrolls and is reported, a palm after the pen is ignored, the mouse can still draw', () => {
    const changes: PenChange[] = [];
    const ignored = vi.fn();
    render(<PenCanvas toolbar={false} height={300} penOnly mouseDraws onTouchIgnored={ignored} onChange={(c) => changes.push(c)} />);
    drag('touch', [[1, 1], [20, 90]]);
    expect(changes).toHaveLength(0);
    expect(ignored).toHaveBeenCalledTimes(1);
    expect((window.scrollBy as unknown as ReturnType<typeof vi.fn>).mock.calls.length).toBeGreaterThan(0); // finger moved the page
    drag('mouse', [[1, 1], [20, 20]]);
    expect(changes).toHaveLength(1); // desktop mouse writes
    drag('pen', [[5, 5], [40, 40]]);
    expect(changes).toHaveLength(2);
    drag('touch', [[10, 10], [30, 30]], { width: 90, height: 90, pointerId: 4 }); // big contact right after the pen
    expect(changes).toHaveLength(2);
    expect(ignored).toHaveBeenCalledTimes(1); // palms are not "a finger that wanted to draw"
  });

  it('with Finger draws (penOnly false) touch writes', () => {
    const changes: PenChange[] = [];
    render(<PenCanvas toolbar={false} height={300} penOnly={false} onChange={(c) => changes.push(c)} />);
    drag('touch', [[1, 1], [40, 40], [60, 20]]);
    expect(changes).toHaveLength(1);
  });

  it('the old toolbar still works when the parent does not take over (v1 workspace)', () => {
    render(<PenCanvas height={300} />);
    expect(screen.getByRole('button', { name: 'Pen only' })).toBeTruthy();
    expect(screen.getByRole('toolbar', { name: 'Writing tools' })).toBeTruthy();
  });
});
