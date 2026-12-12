'use client';

import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Ctx, drawAll, drawSegment, drawStroke, renderStrokesToBlob, tokenColor } from './drawing';
import {
  DEFAULT_ERASER_RADIUS,
  DEFAULT_PEN_WIDTH,
  History,
  Point,
  Stroke,
  canRedo,
  canUndo,
  clearAll,
  deserialise,
  emptyHistory,
  eraseAt,
  newStrokeId,
  pushState,
  redo,
  serialise,
  setPresent,
  undo,
} from './strokes';
import { ui } from '@/components/mypapers/ui';

export interface PenChange {
  strokesJson: string;
  strokes: Stroke[];
  width: number;
  height: number;
}
export interface PenCanvasHandle {
  /** PNG of the pad: white background, dark ink */
  exportPng: () => Promise<Blob | null>;
  getStrokes: () => Stroke[];
}
interface Props {
  initialStrokesJson?: string | null;
  onChange?: (change: PenChange) => void;
  /** CSS height of the pad in px */
  height?: number;
}

const FALLBACK_WIDTH = 640;
const tool = `inline-flex min-h-[2.75rem] min-w-[2.75rem] items-center justify-center rounded-t-md border border-line-strong bg-surface-raised px-t-sm text-step--1 font-medium text-ink hover:bg-surface-sunken disabled:cursor-not-allowed disabled:opacity-40 aria-pressed:border-accent aria-pressed:bg-accent aria-pressed:text-accent-on focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus`;

/** Nearest ancestor that can scroll vertically, else the window. */
function scrollParent(el: HTMLElement | null): HTMLElement | null {
  for (let n = el?.parentElement ?? null; n; n = n.parentElement) {
    const oy = getComputedStyle(n).overflowY;
    if ((oy === 'auto' || oy === 'scroll') && n.scrollHeight > n.clientHeight) return n;
  }
  return null;
}

const PenCanvas = forwardRef<PenCanvasHandle, Props>(function PenCanvas({ initialStrokesJson, onChange, height = 360 }, ref) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const historyRef = useRef<History>(emptyHistory(deserialise(initialStrokesJson).strokes));
  const [history, setHistory] = useState<History>(historyRef.current);
  const [size, setSize] = useState({ w: FALLBACK_WIDTH, h: height });
  const [dpr, setDpr] = useState(1);
  const [penOnly, setPenOnly] = useState(false);
  const [activeTool, setActiveTool] = useState<'pen' | 'eraser'>('pen');
  const userToggledPenOnly = useRef(false);
  const gesture = useRef<{ id: number; kind: 'pen' | 'eraser' | 'scroll'; stroke?: Stroke; erased?: boolean; lastY?: number; lastX?: number } | null>(null);
  const firstRender = useRef(true);

  const apply = useCallback((fn: (h: History) => History) => {
    historyRef.current = fn(historyRef.current);
    setHistory(historyRef.current);
  }, []);

  /* size: follow the wrapper width, keep fixed height, scale the backing store by devicePixelRatio */
  useEffect(() => {
    const measure = () => {
      const w = wrapRef.current?.getBoundingClientRect().width || wrapRef.current?.clientWidth || FALLBACK_WIDTH;
      setSize((s) => (Math.abs(s.w - w) < 0.5 && s.h === height ? s : { w: Math.round(w), h: height }));
      setDpr(window.devicePixelRatio || 1);
    };
    measure();
    if (typeof ResizeObserver === 'undefined' || !wrapRef.current) return;
    const ro = new ResizeObserver(measure);
    ro.observe(wrapRef.current);
    return () => ro.disconnect();
  }, [height]);

  const getCtx = useCallback((): Ctx | null => {
    const c = canvasRef.current?.getContext('2d') as (CanvasRenderingContext2D | null | undefined);
    if (!c) return null;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    return c;
  }, [dpr]);

  const redraw = useCallback(() => {
    const ctx = getCtx();
    if (!ctx) return;
    ctx.clearRect(0, 0, size.w, size.h);
    drawAll(ctx, historyRef.current.present, tokenColor('--c-ink', 'black'));
  }, [getCtx, size.w, size.h]);

  // Setting canvas.width clears it, so redraw after any size/dpr/history change.
  useEffect(() => {
    redraw();
  }, [redraw, history.present]);

  // Report changes of the stroke data (not the initial render).
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    onChange?.({ strokesJson: serialise(history.present, size.w, size.h), strokes: history.present, width: size.w, height: size.h });
    // size changes alone must not look like an edit
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [history.present]);

  useImperativeHandle(ref, () => ({
    exportPng: () => renderStrokesToBlob(historyRef.current.present, size.w, size.h),
    getStrokes: () => historyRef.current.present,
  }), [size.w, size.h]);

  const detectPen = (e: React.PointerEvent) => {
    if (e.pointerType === 'pen' && !userToggledPenOnly.current) setPenOnly(true);
  };

  const pointFrom = (e: { clientX: number; clientY: number; pressure: number; timeStamp: number }): Point => {
    const r = canvasRef.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top, p: e.pressure, t: e.timeStamp };
  };

  const eraseHere = (pt: Point) => {
    const g = gesture.current!;
    const next = eraseAt(historyRef.current.present, pt.x, pt.y, DEFAULT_ERASER_RADIUS);
    if (next === historyRef.current.present) return;
    // first hit of a drag is the undo step; later hits of the same drag just update the present
    apply((h) => (g.erased ? setPresent(h, next) : pushState(h, next)));
    g.erased = true;
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    detectPen(e);
    if (gesture.current) return; // one pointer at a time: a second finger or palm never starts a stroke
    const isPen = e.pointerType === 'pen';
    if (penOnly && !isPen) {
      // Finger (or mouse) in pen-only mode: do not draw. Fingers scroll the page by hand because
      // touch-action must stay "none" or a stylus would scroll instead of write.
      if (e.pointerType === 'touch') gesture.current = { id: e.pointerId, kind: 'scroll', lastX: e.clientX, lastY: e.clientY };
      return;
    }
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault?.();
    try {
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } catch {
      /* capture is best effort */
    }
    const pt = pointFrom(e);
    const penEraserButton = isPen && (e.buttons & 32) !== 0;
    if (activeTool === 'eraser' || penEraserButton) {
      gesture.current = { id: e.pointerId, kind: 'eraser' };
      eraseHere(pt);
      return;
    }
    const stroke: Stroke = { id: newStrokeId(), width: DEFAULT_PEN_WIDTH, points: [pt] };
    gesture.current = { id: e.pointerId, kind: 'pen', stroke };
    const ctx = getCtx();
    if (ctx) drawStroke(ctx, stroke, tokenColor('--c-ink', 'black'));
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    detectPen(e);
    const g = gesture.current;
    if (!g || g.id !== e.pointerId) return;
    if (g.kind === 'scroll') {
      const dy = (g.lastY ?? e.clientY) - e.clientY;
      const dx = (g.lastX ?? e.clientX) - e.clientX;
      g.lastY = e.clientY;
      g.lastX = e.clientX;
      const sp = scrollParent(canvasRef.current);
      if (sp) sp.scrollBy?.(dx, dy);
      else window.scrollBy?.(dx, dy);
      return;
    }
    const native = e.nativeEvent as PointerEvent;
    const events = typeof native?.getCoalescedEvents === 'function' && native.getCoalescedEvents().length ? native.getCoalescedEvents() : [e];
    for (const ev of events) {
      const pt = pointFrom(ev as { clientX: number; clientY: number; pressure: number; timeStamp: number });
      if (g.kind === 'eraser') {
        eraseHere(pt);
      } else if (g.stroke) {
        const prev = g.stroke.points[g.stroke.points.length - 1];
        g.stroke.points.push(pt);
        const ctx = getCtx();
        if (ctx) drawSegment(ctx, prev, pt, g.stroke.width, tokenColor('--c-ink', 'black'));
      }
    }
  };

  const endGesture = (e: React.PointerEvent<HTMLCanvasElement>, cancelled: boolean) => {
    const g = gesture.current;
    if (!g || g.id !== e.pointerId) return;
    gesture.current = null;
    if (g.kind === 'pen' && g.stroke) {
      if (cancelled && g.stroke.points.length < 2) {
        redraw();
        return;
      }
      const stroke = g.stroke;
      apply((h) => pushState(h, [...h.present, stroke]));
    }
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      apply(e.shiftKey ? redo : undo);
    }
  };

  return (
    <div onKeyDown={onKeyDown}>
      <div role="toolbar" aria-label="Writing tools" className="mb-t-xs flex flex-wrap items-center gap-t-xs">
        <button type="button" className={tool} aria-pressed={activeTool === 'pen'} onClick={() => setActiveTool('pen')}>Pen</button>
        <button type="button" className={tool} aria-pressed={activeTool === 'eraser'} onClick={() => setActiveTool('eraser')}>Eraser</button>
        <button type="button" className={tool} aria-label="Undo" disabled={!canUndo(history)} onClick={() => apply(undo)}>Undo</button>
        <button type="button" className={tool} aria-label="Redo" disabled={!canRedo(history)} onClick={() => apply(redo)}>Redo</button>
        <button type="button" className={tool} aria-label="Clear the pad (you can undo)" disabled={history.present.length === 0} onClick={() => apply(clearAll)}>Clear</button>
        <button
          type="button"
          className={`${tool} sm:ml-auto`}
          aria-pressed={penOnly}
          title="When on, only the pen writes. Your finger scrolls the page and a resting palm is ignored."
          onClick={() => {
            userToggledPenOnly.current = true;
            setPenOnly((v) => !v);
          }}
        >
          Pen only
        </button>
      </div>
      <div ref={wrapRef} className="w-full overflow-hidden rounded-t-lg border border-dashed border-line-strong bg-surface-raised">
        <canvas
          ref={canvasRef}
          role="img"
          aria-label="Writing pad. Use a pen, or switch to Type or Photo for another way to answer."
          data-testid="pen-canvas"
          data-pen-only={penOnly}
          width={Math.round(size.w * dpr)}
          height={Math.round(size.h * dpr)}
          style={{ width: size.w, height: size.h, touchAction: 'none', display: 'block' }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={(e) => endGesture(e, false)}
          onPointerCancel={(e) => endGesture(e, true)}
          onPointerEnter={detectPen}
          onContextMenu={(e) => e.preventDefault()}
        />
      </div>
      <p className={`${ui.muted} mt-t-2xs`}>
        {penOnly ? 'Pen only is on: your pen writes, your finger scrolls.' : 'Pen only is off: pen, finger or mouse can write.'}
      </p>
    </div>
  );
});

export default PenCanvas;
