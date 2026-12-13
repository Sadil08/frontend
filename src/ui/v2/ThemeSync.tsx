'use client';

import { useEffect } from 'react';
import { applyToDocument, persistUiParam, useUiSettings } from './settings';

/**
 * Keeps <html> in step with the settings after hydration: theme switch from the account menu, OS scheme changes
 * while the preference is Auto, and viewport-fit=cover (safe-area insets only work with it) while the flag is on.
 * Renders nothing. The first paint is handled by the inline bootstrap script, not by this component.
 */
export default function ThemeSync() {
  const s = useUiSettings();
  useEffect(() => {
    try {
      persistUiParam(window.localStorage, window.location.search);
    } catch {
      /* storage blocked */
    }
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
  }, [s]);
  return null;
}
