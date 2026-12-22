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
  neededHeight,
  redo,
  scaleHistory,
  scaleStrokes,
  serialise,
  setPresent,
  shouldKeepPoint,
  simplifyStroke,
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
  /** PNG of the pad: white background, dark ink, whatever the on-screen theme is */
  exportPng: () => Promise<Blob | null>;
  getStrokes: () => Stroke[];
  /** controls for an external toolbar (the v2 workspace draws its own) */
  undo: () => void;
  redo: () => void;
  clear: () => void;
  setTool: (tool: 'pen' | 'eraser') => void;
}
/** What an external toolbar needs to show. */
export interface PadUiState {
  canUndo: boolean;
  canRedo: boolean;
  hasInk: boolean;
  tool: 'pen' | 'eraser';
  penOnly: boolean;
  /** a real pen has been seen on this pad */
  penSeen: boolean;
}
interface Props {
  initialStrokesJson?: string | null;
  onChange?: (change: PenChange) => void;
  /** CSS height of the pad in px */
  height?: number;
  /** false: no built-in toolbar or caption; the parent drives the pad through the handle (v2 workspace) */
  toolbar?: boolean;
  /** CSS custom property (RGB channels) the ink is drawn with. Strokes never store a colour, so this is purely how they look. */
  inkToken?: string;
  /** controlled "pen only" (touch scrolls, a pen writes). Left undefined: the pad turns it on by itself when a pen shows up. */
  penOnly?: boolean;
  /** with pen only on, the mouse still draws (desktop); touch stays a scroller */
  mouseDraws?: boolean;
  onUiState?: (s: PadUiState) => void;
  /** a finger touch was ignored (pen only on): lets the parent explain "Finger draws" */
  onTouchIgnored?: () => void;
  /** classes for the pad surface (replaces the default dashed card look) */
  surfaceClassName?: string;
}

const FALLBACK_WIDTH = 640;
/** A touch contact bigger than this (CSS px) is a palm, not a fingertip. */
const PALM_SIZE = 30;
/** After a pen event, touches for this long are treated as a resting hand. */
const PEN_RECENT_MS = 1000;
const tool = `inline-flex min-h-[2.75rem] min-w-[2.75rem] items-center justify-center rounded-t-md border border-line-strong bg-surface-raised px-t-sm text-step--1 font-medium text-ink hover:bg-surface-sunken disabled:cursor-not-allowed disabled:opacity-40 aria-pressed:border-accent aria-pressed:bg-accent aria-pressed:text-accent-on focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus`;

/** Nearest ancestor that can scroll vertically, else the window. */
function scrollParent(el: HTMLElement | null): HTMLElement | null {
  for (let n = el?.parentElement ?? null; n; n = n.parentElement) {
    const oy = getComputedStyle(n).overflowY;
    if ((oy === 'auto' || oy === 'scroll') && n.scrollHeight > n.clientHeight) return n;
  }
  return null;
}

/** Bumps whenever <html data-theme> changes, so the pad repaints its ink in the new theme's colour. */
function useThemeEpoch(): number {
  const [epoch, setEpoch] = useState(0);
  useEffect(() => {
    if (typeof MutationObserver === 'undefined') return;
    const mo = new MutationObserver(() => setEpoch((n) => n + 1));
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] });
    return () => mo.disconnect();
  }, []);
  return epoch;
}

const PenCanvas = forwardRef<PenCanvasHandle, Props>(function PenCanvas(
  { initialStrokesJson, onChange, height = 360, toolbar = true, inkToken = '--c-ink', penOnly: penOnlyProp, mouseDraws = false, onUiState, onTouchIgnored, surfaceClassName },
  ref
) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const historyRef = useRef<History>(emptyHistory(deserialise(initialStrokesJson).strokes));
  const [history, setHistory] = useState<History>(historyRef.current);
  const [size, setSize] = useState({ w: FALLBACK_WIDTH, h: height });
  const [dpr, setDpr] = useState(1);
  const [penOnlyState, setPenOnly] = useState(false);
  const penOnly = penOnlyProp ?? penOnlyState;
  const [penSeen, setPenSeen] = useState(false);
  const themeEpoch = useThemeEpoch();
  const [activeTool, setActiveTool] = useState<'pen' | 'eraser'>('pen');
  const userToggledPenOnly = useRef(false);
  // Drawing and scrolling have separate slots, so a palm that is only scrolling never blocks the pen.
  const gesture = useRef<{ id: number; type: string; kind: 'pen' | 'eraser'; stroke?: Stroke; erased?: boolean } | null>(null);
  const scrollG = useRef<{ id: number; lastX: number; lastY: number; parent: HTMLElement | null } | null>(null);
  const lastPenAt = useRef(-Infinity);
  /** pad width the stored points are expressed in; strokes are rescaled when the pad width changes */
  const logicalW = useRef<number | null>(deserialise(initialStrokesJson).width || null);
  /** states produced by a resize rescale: they are not edits and must not be reported or saved */
  const rescaled = useRef(new WeakSet<Stroke[]>());
  const firstRender = useRef(true);
  // Debug readout: add ?pendebug=1 to the address. Counts what the browser really sends the pad, so a pen
  // that "stops" can be told apart from one the browser cancelled (cancel / lostcapture) or never reported.
  const debugOn = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('pendebug') === '1';
  const counts = useRef<Record<string, number>>({});
  const lastKind = useRef('');
  const [debugText, setDebugText] = useState('');
  const tally = (kind: string, e: React.PointerEvent) => {
    if (!debugOn) return;
    counts.current[kind] = (counts.current[kind] ?? 0) + 1;
    lastKind.current = `${kind} ${e.pointerType} p=${e.pressure.toFixed(2)}`;
  };
  useEffect(() => {
    if (!debugOn) return;
    const t = setInterval(() => {
      const c = counts.current;
      setDebugText(`down ${c.down ?? 0}  move ${c.move ?? 0}  up ${c.up ?? 0}  cancel ${c.cancel ?? 0}  lostcapture ${c.lostcapture ?? 0}  | last: ${lastKind.current}`);
    }, 250);
    return () => clearInterval(t);
  }, [debugOn]);
  /** a resize arrived while the pen was down; applied when it lifts */
  const measureAgain = useRef(false);
  const measureNow = useRef<(() => void) | null>(null);

  // iPad Safari may start its own scroll, selection or magnifier gesture in the middle of a stroke and then
  // cancels the pen: the rest of the word is lost. Pen and finger both reach us as pointer events, and a
  // finger scrolls the page by hand (see scrollG), so the native touch gestures are never needed on the pad.
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const stop = (ev: TouchEvent) => {
      if (ev.cancelable) ev.preventDefault();
    };
    el.addEventListener('touchstart', stop, { passive: false });
    el.addEventListener('touchmove', stop, { passive: false });
    return () => {
      el.removeEventListener('touchstart', stop);
      el.removeEventListener('touchmove', stop);
    };
  }, []);

  const apply = useCallback((fn: (h: History) => History) => {
    historyRef.current = fn(historyRef.current);
    setHistory(historyRef.current);
  }, []);

  /* size: follow the wrapper width, keep fixed height, scale the backing store by devicePixelRatio */
  useEffect(() => {
    const measure = () => {
      // Never resize the canvas under a pen that is writing: that clears it and can cut the stroke short.
      // Wait for the pen to lift, then measure once (see endGesture).
      if (gesture.current) {
        measureAgain.current = true;
        return;
      }
      const w = wrapRef.current?.getBoundingClientRect().width || wrapRef.current?.clientWidth || FALLBACK_WIDTH;
      setSize((s) => (Math.abs(s.w - w) < 0.5 && s.h === height ? s : { w: Math.round(w), h: height }));
      setDpr(window.devicePixelRatio || 1);
    };
    measureNow.current = measure;
    measure();
    window.addEventListener('resize', measure); // also catches a devicePixelRatio change (window moved to another display)
    if (typeof ResizeObserver === 'undefined' || !wrapRef.current) return () => window.removeEventListener('resize', measure);
    const ro = new ResizeObserver(measure);
    ro.observe(wrapRef.current);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [height]);

  // Keep ink the same shape when the pad gets narrower or wider (rotation, phone vs iPad): scale all points.
  useEffect(() => {
    const from = logicalW.current;
    logicalW.current = size.w;
    if (from === null || Math.abs(from - size.w) < 1) return;
    const factor = size.w / from;
    historyRef.current = scaleHistory(historyRef.current, factor);
    rescaled.current.add(historyRef.current.present); // a resize is not an edit
    const g = gesture.current;
    if (g?.stroke) g.stroke.points = scaleStrokes([g.stroke], factor)[0].points;
    setHistory(historyRef.current);
  }, [size.w]);

  // the pad grows when scaled-up ink would not fit the fixed height
  const padH = neededHeight(history.present, size.h);

  const getCtx = useCallback((): Ctx | null => {
    const c = canvasRef.current?.getContext('2d') as (CanvasRenderingContext2D | null | undefined);
    if (!c) return null;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    return c;
  }, [dpr]);

  const redraw = useCallback(() => {
    const ctx = getCtx();
    if (!ctx) return;
    ctx.clearRect(0, 0, size.w, padH);
    drawAll(ctx, historyRef.current.present, tokenColor(inkToken, 'black'));
    // a stroke still being written is not in the history yet; a repaint (resize, theme, save status moving the
    // layout) must not wipe it, or the pen seems to stop in the middle of a word
    const live = gesture.current;
    if (live?.kind === 'pen' && live.stroke) drawStroke(ctx, live.stroke, tokenColor(inkToken, 'black'));
    // themeEpoch: repaint in the new theme's ink colour when data-theme flips
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [getCtx, size.w, padH, inkToken, themeEpoch]);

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
    if (rescaled.current.has(history.present)) return;
    onChange?.({ strokesJson: serialise(history.present, size.w, padH), strokes: history.present, width: size.w, height: padH });
    // size changes alone must not look like an edit
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [history.present]);

  useImperativeHandle(ref, () => ({
    exportPng: () => renderStrokesToBlob(historyRef.current.present, size.w, padH),
    getStrokes: () => historyRef.current.present,
    undo: () => apply(undo),
    redo: () => apply(redo),
    clear: () => apply(clearAll),
    setTool: (t) => setActiveTool(t),
  }), [size.w, padH, apply]);

  useEffect(() => {
    onUiState?.({
      canUndo: canUndo(history),
      canRedo: canRedo(history),
      hasInk: history.present.length > 0,
      tool: activeTool,
      penOnly,
      penSeen,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [history, activeTool, penOnly, penSeen]);

  const detectPen = (e: React.PointerEvent) => {
    if (e.pointerType !== 'pen') return;
    lastPenAt.current = e.timeStamp || Date.now();
    setPenSeen((v) => v || true);
    if (!userToggledPenOnly.current) setPenOnly(true);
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
    const isPen = e.pointerType === 'pen';
    if (isPen) {
      // The pen always wins: drop a scroll started by a palm, and a stroke a touch/mouse started.
      scrollG.current = null;
      if (gesture.current && gesture.current.type !== 'pen') {
        gesture.current = null;
        redraw();
      }
    }
    if (isPen && gesture.current && gesture.current.type === 'pen' && gesture.current.id !== e.pointerId) {
      // a pen stroke whose end never arrived must not block every later stroke: close it and carry on
      endGesture({ pointerId: gesture.current.id }, false);
    }
    if (gesture.current) return; // one drawing pointer at a time: a second finger or palm never starts a stroke
    if (penOnly && !isPen && !(mouseDraws && e.pointerType === 'mouse')) {
      // Finger (or mouse) in pen-only mode: do not draw. Fingers scroll the page by hand because
      // touch-action must stay "none" or a stylus would scroll instead of write. A palm (big contact, or
      // any touch right after the pen) is ignored completely.
      const palm = e.width > PALM_SIZE || e.height > PALM_SIZE || (e.timeStamp || Date.now()) - lastPenAt.current < PEN_RECENT_MS;
      if (e.pointerType === 'touch' && !palm && !scrollG.current) {
        scrollG.current = { id: e.pointerId, lastX: e.clientX, lastY: e.clientY, parent: scrollParent(canvasRef.current) };
        onTouchIgnored?.();
      }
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
      gesture.current = { id: e.pointerId, type: e.pointerType, kind: 'eraser' };
      eraseHere(pt);
      return;
    }
    const stroke: Stroke = { id: newStrokeId(), width: DEFAULT_PEN_WIDTH, points: [pt] };
    gesture.current = { id: e.pointerId, type: e.pointerType, kind: 'pen', stroke };
    const ctx = getCtx();
    if (ctx) drawStroke(ctx, stroke, tokenColor(inkToken, 'black'));
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    detectPen(e);
    const sg = scrollG.current;
    if (sg && sg.id === e.pointerId && !gesture.current) {
      const dy = sg.lastY - e.clientY;
      const dx = sg.lastX - e.clientX;
      sg.lastY = e.clientY;
      sg.lastX = e.clientX;
      if (sg.parent) sg.parent.scrollBy?.(dx, dy);
      else window.scrollBy?.(dx, dy);
      return;
    }
    const g = gesture.current;
    if (!g || g.id !== e.pointerId) return;
    const native = e.nativeEvent as PointerEvent;
    const events = typeof native?.getCoalescedEvents === 'function' && native.getCoalescedEvents().length ? native.getCoalescedEvents() : [e];
    for (const ev of events) {
      const pt = pointFrom(ev as { clientX: number; clientY: number; pressure: number; timeStamp: number });
      if (g.kind === 'eraser') {
        eraseHere(pt);
      } else if (g.stroke) {
        const prev = g.stroke.points[g.stroke.points.length - 1];
        if (!shouldKeepPoint(prev, pt)) continue; // decimate: sub-pixel jitter only bloats strokesJson
        g.stroke.points.push(pt);
        const ctx = getCtx();
        if (ctx) drawSegment(ctx, prev, pt, g.stroke.width, tokenColor(inkToken, 'black'));
      }
    }
  };

  const endGesture = (e: { pointerId: number }, cancelled: boolean) => {
    if (scrollG.current?.id === e.pointerId) scrollG.current = null;
    const g = gesture.current;
    if (!g || g.id !== e.pointerId) return;
    gesture.current = null;
    if (measureAgain.current) {
      measureAgain.current = false;
      measureNow.current?.();
    }
    if (g.kind === 'pen' && g.stroke) {
      if (cancelled && g.stroke.points.length < 2) {
        redraw();
        return;
      }
      const stroke = simplifyStroke(g.stroke);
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
      {toolbar && (
      <div role="toolbar" aria-label="Writing tools" className="mb-t-xs flex flex-wrap items-center gap-t-xs">
        <button type="button" className={tool} aria-pressed={activeTool === 'pen'} onClick={() => setActiveTool('pen')}>Pen</button>
        <button type="button" className={tool} aria-pressed={activeTool === 'eraser'} onClick={() => setActiveTool('eraser')}>Eraser</button>
        <button type="button" className={tool} aria-label="Undo" title="Undo (Ctrl+Z)" disabled={!canUndo(history)} onClick={() => apply(undo)}>Undo</button>
        <button type="button" className={tool} aria-label="Redo" title="Redo (Ctrl+Shift+Z)" disabled={!canRedo(history)} onClick={() => apply(redo)}>Redo</button>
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
      )}
      <div ref={wrapRef} style={{ contain: 'inline-size' }} className={surfaceClassName ?? 'w-full min-w-0 max-w-full overflow-hidden rounded-t-lg border border-dashed border-line-strong bg-surface-raised'}>
        <canvas
          ref={canvasRef}
          role="img"
          aria-label="Writing pad. Use a pen, or switch to Type or Photo for another way to answer."
          data-testid="pen-canvas"
          data-pen-only={penOnly}
          width={Math.round(size.w * dpr)}
          height={Math.round(padH * dpr)}
          style={{ width: size.w, height: padH, touchAction: 'none', display: 'block', userSelect: 'none', WebkitUserSelect: 'none', WebkitTouchCallout: 'none' } as React.CSSProperties}
          onPointerDown={(e) => { tally('down', e); onPointerDown(e); }}
          onPointerMove={(e) => { tally('move', e); onPointerMove(e); }}
          onPointerUp={(e) => { tally('up', e); endGesture(e, false); }}
          onPointerCancel={(e) => { tally('cancel', e); endGesture(e, true); }}
          onLostPointerCapture={(e) => { tally('lostcapture', e); endGesture(e, false); }}
          onPointerEnter={detectPen}
          onContextMenu={(e) => e.preventDefault()}
        />
      </div>
      {debugOn && <p role="status" data-testid="pen-debug" className="mt-1 break-words rounded bg-surface-sunken p-1 font-mono text-step--1 text-ink">{debugText || 'pen debug on: write on the pad'}</p>}
      {toolbar && (
        <p className={`${ui.muted} mt-t-2xs`}>
          {penOnly ? 'Pen only is on: your pen writes, your finger scrolls.' : 'Pen only is off: pen, finger or mouse can write.'}
        </p>
      )}
    </div>
  );
});

export default PenCanvas;
