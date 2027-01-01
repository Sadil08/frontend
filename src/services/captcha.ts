/**
 * The captcha token for the guarded forms (sign in, sign up, "forgot password", feedback). The widget on the page
 * puts a token here; apiClient sends it in X-Captcha-Token on those posts; a token works once, so the widget is
 * asked to make a fresh one after each. With the captcha off nothing here does anything.
 */
import { useSyncExternalStore } from 'react';

/** The paths the server checks (CaptchaFilter). */
export const GUARDED = ['/api/auth/login', '/api/auth/register', '/api/auth/forgot-password', '/api/auth/resend-verification', '/api/reviews', '/api/improvements', '/api/public/try/mark'];

let token = '';
let required = false;
let resetWidget: (() => void) | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export const captcha = {
  token: () => token,
  setToken(t: string) {
    token = t;
    emit();
  },
  setRequired(r: boolean) {
    required = r;
    emit();
  },
  registerReset(fn: (() => void) | null) {
    resetWidget = fn;
  },
  /** After a guarded request: the token is spent, so the widget makes a new one. */
  spent() {
    token = '';
    emit();
    resetWidget?.();
  },
  /**
   * Resolves once the widget has made a fresh token (true), or after `ms` without one (false). Resolves at once when
   * the captcha is off or a token is already there. Used when two guarded posts follow each other (sign up, then sign in).
   */
  fresh(ms = 20000): Promise<boolean> {
    if (!required || token !== '') return Promise.resolve(true);
    return new Promise((resolve) => {
      const done = (ok: boolean) => {
        clearTimeout(timer);
        listeners.delete(check);
        resolve(ok);
      };
      const check = () => {
        if (token !== '') done(true);
      };
      const timer = setTimeout(() => done(false), ms);
      listeners.add(check);
    });
  },
  isGuarded(url: string | undefined, method: string | undefined): boolean {
    if (!url || method?.toLowerCase() !== 'post') return false;
    const path = url.split('?')[0].replace(/\/+$/, '');
    return GUARDED.includes(path);
  },
  /** For tests. */
  clear() {
    token = '';
    required = false;
    resetWidget = null;
    emit();
  },
};

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** True when the form may be sent: the captcha is off, or the person has passed it. */
export function useCaptchaReady(): boolean {
  const t = useSyncExternalStore(subscribe, () => token, () => '');
  const r = useSyncExternalStore(subscribe, () => required, () => false);
  return !r || t !== '';
}
