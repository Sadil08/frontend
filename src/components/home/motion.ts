/** Timing helpers shared by the home animations. Each scene is a pure function of time. */
export const p = (t: number, a: number, b: number) => Math.max(0, Math.min(1, (t - a) / (b - a)));
export const ease = (x: number) => 1 - Math.pow(1 - x, 3);
export const back = (x: number) => 1 + 3.2 * Math.pow(x - 1, 3) + 2.2 * Math.pow(x - 1, 2);
export const write = (el: HTMLElement, v: number) => { el.style.clipPath = v >= 1 ? 'none' : `inset(-10px ${(1 - v) * 100}% -10px -4px)`; };
export const pop = (el: HTMLElement, v: number, turn = 0) => {
  el.style.opacity = v > 0 ? '1' : '0';
  el.style.transform = `scale(${v > 0 ? back(v) : 0}) rotate(${turn}deg)`;
};
export const draw = (el: SVGElement, v: number) => {
  el.style.strokeDasharray = '1';
  el.style.strokeDashoffset = String(1 - v);
  el.style.opacity = v > 0 ? '1' : '0';
};

/**
 * Runs `frame` while `el` is on screen. With reduced motion, or no animation support, it draws the `still` moment once.
 * Returns the cleanup.
 */
export function animate(el: Element, frame: (ms: number) => void, still: number): () => void {
  const reduced = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced || typeof window.requestAnimationFrame !== 'function') {
    frame(still);
    return () => {};
  }
  let id = 0;
  let start: number | null = null;
  const tick = (now: number) => {
    start ??= now;
    frame(now - start);
    id = requestAnimationFrame(tick);
  };
  const run = (on: boolean) => {
    cancelAnimationFrame(id);
    if (on) { start = null; id = requestAnimationFrame(tick); }
  };
  if (typeof IntersectionObserver === 'undefined') { run(true); return () => cancelAnimationFrame(id); }
  const io = new IntersectionObserver(([e]) => run(e.isIntersecting));
  io.observe(el);
  return () => { io.disconnect(); cancelAnimationFrame(id); };
}
