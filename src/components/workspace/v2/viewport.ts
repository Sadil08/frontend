'use client';

import { useEffect, useState } from 'react';

/** Height the on-screen keyboard takes from the visual viewport; small differences (browser bars) count as 0. */
export function keyboardInset(innerHeight: number, vvHeight: number, vvOffsetTop: number): number {
  const d = Math.round(innerHeight - vvHeight - vvOffsetTop);
  return d > 100 ? d : 0;
}

/** visualViewport shrinks when the on-screen keyboard opens (iOS leaves the layout viewport alone). */
export function useKeyboardInset(): number {
  const [inset, setInset] = useState(0);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const update = () => setInset(keyboardInset(window.innerHeight, vv.height, vv.offsetTop));
    update();
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    return () => {
      vv.removeEventListener('resize', update);
      vv.removeEventListener('scroll', update);
    };
  }, []);
  return inset;
}

/** Current visual viewport height in px (null until measured or when unsupported); the workspace sizes itself with it. */
export function useVisualViewportHeight(): number | null {
  const [h, setH] = useState<number | null>(null);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const update = () => setH(Math.round(vv.height));
    update();
    vv.addEventListener('resize', update);
    return () => vv.removeEventListener('resize', update);
  }, []);
  return h;
}

const readTheme = (): 'day' | 'night' =>
  typeof document !== 'undefined' && document.documentElement.getAttribute('data-theme') === 'night' ? 'night' : 'day';

/** Resolved theme ('day' | 'night') from <html data-theme>, kept in step with the theme switch. */
export function useResolvedTheme(): 'day' | 'night' {
  const [t, setT] = useState<'day' | 'night'>('day');
  useEffect(() => {
    setT(readTheme());
    const mo = new MutationObserver(() => setT(readTheme()));
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => mo.disconnect();
  }, []);
  return t;
}

/** A preference kept in localStorage (blocked storage just means it does not persist). */
export function usePersisted(key: string, initial: string): [string, (v: string) => void] {
  const [v, setV] = useState(initial);
  useEffect(() => {
    try {
      const s = localStorage.getItem(key);
      if (s !== null) setV(s);
    } catch {
      /* storage blocked */
    }
  }, [key]);
  const set = (next: string) => {
    setV(next);
    try {
      localStorage.setItem(key, next);
    } catch {
      /* ignore */
    }
  };
  return [v, set];
}
