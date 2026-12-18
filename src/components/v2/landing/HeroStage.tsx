'use client';

import { useRef, type PointerEvent, type ReactNode } from 'react';
import './hero3d.css';

const MAX_TILT = 5; // degrees: enough to read as depth, small enough to keep the text sharp

/**
 * The hero's marked paper as a sheet lying on a small stack. It leans towards the mouse; on touch screens, and with
 * reduced motion (OS or account setting), it keeps one still pose. CSS 3D only: no library, no canvas.
 */
export default function HeroStage({ children, chips }: { children: ReactNode; chips?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);

  const lean = (x: number, y: number) => {
    ref.current?.style.setProperty('--tilt-x', `${x.toFixed(2)}deg`);
    ref.current?.style.setProperty('--tilt-y', `${y.toFixed(2)}deg`);
  };

  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    if (!r.width || !r.height) return;
    lean(-((e.clientY - r.top) / r.height - 0.5) * 2 * MAX_TILT, ((e.clientX - r.left) / r.width - 0.5) * 2 * MAX_TILT);
  };

  const rest = () => {
    ref.current?.style.removeProperty('--tilt-x');
    ref.current?.style.removeProperty('--tilt-y');
  };

  return (
    <div ref={ref} className="hero3d" onPointerMove={onMove} onPointerLeave={rest} data-testid="hero-stage">
      <div className="hero3d-body">
        <span className="hero3d-sheet hero3d-sheet-back" aria-hidden="true" />
        <span className="hero3d-sheet hero3d-sheet-mid" aria-hidden="true" />
        <div className="hero3d-face">{children}</div>
        {chips ? (
          <>
            <span className="hero3d-chip hero3d-chip-a text-positive" aria-hidden="true">+1 method</span>
            <span className="hero3d-chip hero3d-chip-b text-pen" aria-hidden="true">Check your signs</span>
          </>
        ) : null}
      </div>
    </div>
  );
}
