'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@/ui/v2/Button';

type Stroke = [number, number][];
const WIDTH = 1000;

const SAVE_MAX = 150_000;

/**
 * Write with a finger, a pen or the mouse. With `onMark` it gives a white PNG of the page to whoever marks it; without
 * it, it is a notepad for working that stays on this device (under `storageKey`) and is never sent anywhere.
 */
export default function WritingPad({ busy = false, onMark, storageKey, startHeight = 560 }: {
  busy?: boolean; onMark?: (png: string) => void; storageKey?: string; startHeight?: number;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const strokes = useRef<Stroke[]>([]);
  const drawing = useRef(false);
  const [height, setHeight] = useState(startHeight);
  const [count, setCount] = useState(0);

  const redraw = useCallback(() => {
    const c = canvas.current;
    const g = c?.getContext('2d');
    if (!c || !g) return;
    g.clearRect(0, 0, c.width, c.height);
    g.lineWidth = 3.5;
    g.lineCap = g.lineJoin = 'round';
    g.strokeStyle = '#1d2f6f';
    for (const s of strokes.current) {
      g.beginPath();
      g.moveTo(...s[0]);
      for (const p of s.length > 1 ? s.slice(1) : s) g.lineTo(...p);
      g.stroke();
    }
  }, []);
  useEffect(redraw, [height, redraw]);

  const save = useCallback(() => {
    if (!storageKey) return;
    try {
      const text = JSON.stringify(strokes.current.map((s) => s.map(([x, y]) => [Math.round(x), Math.round(y)])));
      if (text.length < SAVE_MAX) localStorage.setItem(storageKey, text);
    } catch { /* storage full or blocked: the notes last until the page closes */ }
  }, [storageKey]);

  useEffect(() => {
    if (!storageKey) return;
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
      if (Array.isArray(saved)) {
        strokes.current = saved.filter((s): s is Stroke => Array.isArray(s) && s.every((p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite)));
        setCount(strokes.current.length);
        redraw();
      }
    } catch { /* nothing usable saved */ }
  }, [storageKey, redraw]);

  const point = (e: React.PointerEvent<HTMLCanvasElement>): [number, number] => {
    const r = e.currentTarget.getBoundingClientRect();
    return [((e.clientX - r.left) * WIDTH) / r.width, ((e.clientY - r.top) * height) / r.height];
  };

  const send = () => {
    if (!onMark) return;
    const page = document.createElement('canvas');
    page.width = WIDTH;
    page.height = height;
    const g = page.getContext('2d');
    if (!g || !canvas.current) return;
    g.fillStyle = '#fff';
    g.fillRect(0, 0, WIDTH, height);
    g.drawImage(canvas.current, 0, 0);
    onMark(page.toDataURL('image/png'));
  };

  return (
    <div className="flex flex-col gap-2">
      <canvas
        ref={canvas}
        width={WIDTH}
        height={height}
        aria-label="Write your working here"
        className="w-full cursor-crosshair touch-none rounded-t-md border border-line"
        style={{ background: 'repeating-linear-gradient(#fffef9 0 34px, #c9d6ee 34px 35px)' }}
        onPointerDown={(e) => { drawing.current = true; e.currentTarget.setPointerCapture?.(e.pointerId); strokes.current.push([point(e)]); redraw(); }}
        onPointerMove={(e) => { if (drawing.current) { strokes.current[strokes.current.length - 1].push(point(e)); redraw(); } }}
        onPointerUp={() => { drawing.current = false; setCount(strokes.current.length); save(); }}
        onPointerCancel={() => { drawing.current = false; setCount(strokes.current.length); save(); }}
      />
      <div className="flex flex-wrap gap-2">
        {onMark && <Button onClick={send} disabled={busy || count === 0}>{busy ? 'Reading and marking…' : 'Mark my work'}</Button>}
        <Button variant="secondary" disabled={busy || count === 0} onClick={() => { strokes.current.pop(); setCount(strokes.current.length); redraw(); save(); }}>Undo</Button>
        <Button variant="secondary" disabled={busy || count === 0} onClick={() => { strokes.current = []; setCount(0); redraw(); save(); }}>Clear</Button>
        <Button variant="secondary" disabled={busy} onClick={() => setHeight((h) => Math.min(h + 280, 1400))}>More space</Button>
      </div>
    </div>
  );
}
