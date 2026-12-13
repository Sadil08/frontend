'use client';

import { useSyncExternalStore } from 'react';
import { useUiSettings } from '@/ui/v2';

const noop = () => () => undefined;

/**
 * Decides, per route, between the old screen and the v2 screen.
 * 'pending' until the client has hydrated (the flag lives in localStorage, so the server cannot know it): the old
 * screen must not mount and fetch only to be replaced a moment later.
 */
export function useV2Switch(): 'pending' | 'v2' | 'v1' {
  const hydrated = useSyncExternalStore(noop, () => true, () => false);
  const { v2 } = useUiSettings();
  if (!hydrated) return 'pending';
  return v2 ? 'v2' : 'v1';
}

/** True on phones: the shell is under 600px wide (tab bar layout). Same breakpoint as the container query in v2.css. */
export function usePhone(): boolean {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia('(max-width: 599.98px)');
      mq.addEventListener('change', cb);
      return () => mq.removeEventListener('change', cb);
    },
    () => window.matchMedia('(max-width: 599.98px)').matches,
    () => false,
  );
}

/** True when the student asked for reduced motion (OS setting or the in-app switch). */
export function useReducedMotion(): boolean {
  const { motion } = useUiSettings();
  const os = useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
      mq.addEventListener('change', cb);
      return () => mq.removeEventListener('change', cb);
    },
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    () => false,
  );
  return motion === 'reduce' || os;
}
