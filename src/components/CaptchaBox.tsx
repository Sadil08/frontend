'use client';

import { useEffect, useRef, useState } from 'react';
import apiClient from '@/utils/apiClient';
import { captcha } from '@/services/captcha';

declare global {
  interface Window {
    turnstile?: {
      render: (el: HTMLElement, o: Record<string, unknown>) => string;
      reset: (id?: string) => void;
      remove: (id?: string) => void;
    };
  }
}

const SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
let configPromise: Promise<{ enabled: boolean; siteKey: string }> | null = null;
const loadConfig = () =>
  (configPromise ??= apiClient
    .get<{ enabled: boolean; siteKey: string }>('/api/auth/captcha/config', { silent: true })
    .then((r) => r.data)
    .catch(() => ({ enabled: false, siteKey: '' })));

function loadScript(): Promise<void> {
  if (window.turnstile) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${SCRIPT}"]`);
    const s = existing ?? document.createElement('script');
    s.addEventListener('load', () => resolve());
    s.addEventListener('error', () => reject(new Error('captcha script failed')));
    if (!existing) {
      s.src = SCRIPT;
      s.async = true;
      document.head.appendChild(s);
    }
  });
}

/** The "I am not a robot" check, drawn only when the server has the captcha switched on. Put it inside a guarded form. */
export default function CaptchaBox() {
  const holder = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let gone = false;
    let id: string | undefined;
    (async () => {
      const cfg = await loadConfig();
      if (gone || !cfg.enabled) return;
      captcha.setRequired(true);
      try {
        await loadScript();
      } catch {
        if (!gone) setFailed(true);
        return;
      }
      if (gone || !holder.current || !window.turnstile) return;
      id = window.turnstile.render(holder.current, {
        sitekey: cfg.siteKey,
        callback: (t: string) => captcha.setToken(t),
        'expired-callback': () => captcha.setToken(''),
        'error-callback': () => {
          captcha.setToken('');
          setFailed(true);
        },
      });
      captcha.registerReset(() => id && window.turnstile?.reset(id));
    })();
    return () => {
      gone = true;
      captcha.registerReset(null);
      captcha.setRequired(false);
      captcha.setToken('');
      if (id) window.turnstile?.remove(id);
    };
  }, []);

  return (
    <>
      <div ref={holder} data-testid="captcha" />
      {failed ? <p role="alert" className="m-0 text-step--1 text-negative">The robot check did not load. Reload the page and try again.</p> : null}
    </>
  );
}
