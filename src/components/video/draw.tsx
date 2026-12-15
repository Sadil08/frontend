/** What the pictures share: timing over a scene (p from 0 to 1) and words written inside the drawing. */
import type { ReactNode } from 'react';

export const clamp = (v: number) => Math.max(0, Math.min(1, v));
/** 0 before {@code from}, 1 after {@code to}. */
export const phase = (p: number, from: number, to: number) => clamp((p - from) / (to - from));
export const ease = (v: number) => (v < 0.5 ? 4 * v ** 3 : 1 - (-2 * v + 2) ** 3 / 2);
export const pop = (v: number) => 1 + 2.7 * (v - 1) ** 3 + 1.7 * (v - 1) ** 2;
export const mix = (a: number, b: number, v: number) => a + (b - a) * v;

export function Words({ x, y, size = 26, className = 'fill-ink', hand, anchor = 'middle', opacity, halo, children }: { x: number; y: number; size?: number; className?: string; hand?: boolean; anchor?: 'start' | 'middle' | 'end'; opacity?: number; /** A rim of background colour, so words over lines stay readable. */ halo?: boolean; children: ReactNode }) {
  return (
    <text x={x} y={y} fontSize={size} textAnchor={anchor} fontWeight={700} opacity={opacity} className={`${className} font-sans ${halo ? 'stroke-paper' : ''}`} paintOrder={halo ? 'stroke' : undefined} strokeWidth={halo ? 6 : undefined} style={hand ? { fontFamily: 'var(--font-hand)' } : undefined}>
      {children}
    </text>
  );
}

/** An arrow from x,y in the direction {@code dir} (degrees, anticlockwise from the right) that grows as {@code grow} goes to 1. */
export function Arrow({ x, y, dir, length, label, grow = 1, stroke = 'stroke-accent', fill = 'fill-accent' }: { x: number; y: number; dir: number; length: number; label?: string; grow?: number; stroke?: string; fill?: string }) {
  if (grow <= 0) return null;
  const a = (dir * Math.PI) / 180;
  const [cos, sin] = [Math.cos(a), -Math.sin(a)];
  const l = length * grow;
  const [ex, ey] = [x + l * cos, y + l * sin];
  const head = `M${ex} ${ey}L${ex - 18 * cos + 9 * sin} ${ey - 18 * sin - 9 * cos}L${ex - 18 * cos - 9 * sin} ${ey - 18 * sin + 9 * cos}Z`;
  return (
    <g>
      <path d={`M${x} ${y}L${ex - 12 * cos} ${ey - 12 * sin}`} className={stroke} strokeWidth={5} strokeLinecap="round" fill="none" />
      <path d={head} className={fill} />
      {label ? <Words x={ex + 14 * cos} y={ey + 24 * sin + 9} anchor={cos > 0.4 ? 'start' : cos < -0.4 ? 'end' : 'middle'} opacity={clamp(grow * 2 - 1)} halo>{label}</Words> : null}
    </g>
  );
}
