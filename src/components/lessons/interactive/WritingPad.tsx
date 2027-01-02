'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@/ui/v2/Button';

type Stroke = [number, number][];
const WIDTH = 1000;

/** Write with a finger, a pen or the mouse. Gives a white PNG of the page to whoever marks it. */
export default function WritingPad({ busy, onMark }: { busy: boolean; onMark: (png: string) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const strokes = useRef<Stroke[]>([]);
  const drawing = useRef(false);
  const [height, setHeight] = useState(560);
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

  const point = (e: React.PointerEvent<HTMLCanvasElement>): [number, number] => {
    const r = e.currentTarget.getBoundingClientRect();
    return [((e.clientX - r.left) * WIDTH) / r.width, ((e.clientY - r.top) * height) / r.height];
  };

  const send = () => {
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
        onPointerUp={() => { drawing.current = false; setCount(strokes.current.length); }}
        onPointerCancel={() => { drawing.current = false; setCount(strokes.current.length); }}
      />
      <div className="flex flex-wrap gap-2">
        <Button onClick={send} disabled={busy || count === 0}>{busy ? 'Reading and marking…' : 'Mark my work'}</Button>
        <Button variant="secondary" disabled={busy || count === 0} onClick={() => { strokes.current.pop(); setCount(strokes.current.length); redraw(); }}>Undo</Button>
        <Button variant="secondary" disabled={busy || count === 0} onClick={() => { strokes.current = []; setCount(0); redraw(); }}>Clear</Button>
        <Button variant="secondary" disabled={busy} onClick={() => setHeight((h) => Math.min(h + 280, 1400))}>More space</Button>
      </div>
    </div>
  );
}
