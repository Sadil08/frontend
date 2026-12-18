'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { isStaffRoute, isV2FirstRoute } from './routes';
import { applyToDocument, persistUiParam, useUiSettings } from './settings';

/**
 * Keeps <html> in step with the settings after hydration: theme switch from the account menu, OS scheme changes
 * while the preference is Auto, and viewport-fit=cover (safe-area insets only work with it) while the flag is on.
 * v2-first routes (landing, auth, about, legal) count as "flag on" without changing the stored flag.
 * Renders nothing. The first paint is handled by the inline bootstrap script, not by this component.
 */
export default function ThemeSync() {
  const stored = useUiSettings();
  const pathname = usePathname();
  const forced = isV2FirstRoute(pathname) || isStaffRoute(pathname);
  const v2 = stored.v2 || forced;
  const { theme, motion } = stored;
  useEffect(() => {
    try {
      persistUiParam(window.localStorage, window.location.search);
    } catch {
      /* storage blocked */
    }
    const s = { v2, theme, motion };
    const mq = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-color-scheme: dark)') : null;
    const apply = () => applyToDocument(document, s, !!mq?.matches);
    apply();
    if (s.v2) {
      const meta = document.querySelector('meta[name="viewport"]');
      const c = meta?.getAttribute('content') ?? '';
      if (meta && !c.includes('viewport-fit')) meta.setAttribute('content', `${c}, viewport-fit=cover`);
    }
    if (!mq || s.theme !== 'auto') return;
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [v2, theme, motion]);
  return null;
}
