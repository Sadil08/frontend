'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, type ReactNode } from 'react';
import { IconButton } from './IconButton';
import { Icon, type IconName } from './icons';
import { cx } from './cx';

export type ToastTone = 'info' | 'positive' | 'pen';
export interface ToastItem {
  id: number;
  tone: ToastTone;
  title: string;
  body?: string;
  /** ms; 0 keeps it until dismissed */
  duration: number;
}
export type ToastAction = { type: 'push'; toast: ToastItem } | { type: 'dismiss'; id: number };

/** At most 3 toasts at once: the oldest goes first. */
export const MAX_TOASTS = 3;
export function toastReducer(state: ToastItem[], action: ToastAction): ToastItem[] {
  if (action.type === 'dismiss') return state.filter((t) => t.id !== action.id);
  return [...state, action.toast].slice(-MAX_TOASTS);
}

interface Ctx {
  push: (t: { title: string; body?: string; tone?: ToastTone; duration?: number }) => number;
  dismiss: (id: number) => void;
}
const ToastContext = createContext<Ctx | null>(null);
let nextId = 1;

export function useToast(): Ctx {
  const c = useContext(ToastContext);
  if (!c) throw new Error('useToast must be used inside <ToastProvider>');
  return c;
}

const TONE: Record<ToastTone, { box: string; icon: IconName; word: string }> = {
  info: { box: 'border-accent', icon: 'info', word: 'Note' },
  positive: { box: 'border-positive', icon: 'tick', word: 'Done' },
  pen: { box: 'border-pen', icon: 'cross', word: 'Problem' },
};

function ToastView({ toast, onDismiss }: { toast: ToastItem; onDismiss: (id: number) => void }) {
  useEffect(() => {
    if (!toast.duration) return;
    const h = setTimeout(() => onDismiss(toast.id), toast.duration);
    return () => clearTimeout(h);
  }, [toast.id, toast.duration, onDismiss]);
  const t = TONE[toast.tone];
  return (
    <div role={toast.tone === 'pen' ? 'alert' : 'status'} className={cx('v2-toast pointer-events-auto flex items-start gap-2 rounded-t-lg border bg-surface-raised p-3 text-ink shadow-t-2', t.box)}>
      <Icon name={t.icon} size={20} strokeWidth={2.5} className="mt-2.5 shrink-0" />
      <div className="min-w-0 flex-1 py-2">
        <p className="font-semibold">
          <span className="v2-sr-only">{t.word}: </span>
          {toast.title}
        </p>
        {toast.body ? <p className="text-step--1 text-ink-soft">{toast.body}</p> : null}
      </div>
      <IconButton label="Dismiss notification" icon={<Icon name="close" />} onClick={() => onDismiss(toast.id)} />
    </div>
  );
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, dispatch] = useReducer(toastReducer, []);
  const dismiss = useCallback((id: number) => dispatch({ type: 'dismiss', id }), []);
  const push = useCallback<Ctx['push']>((t) => {
    const id = nextId++;
    dispatch({ type: 'push', toast: { id, tone: t.tone ?? 'info', title: t.title, body: t.body, duration: t.duration ?? 5000 } });
    return id;
  }, []);
  const value = useMemo(() => ({ push, dismiss }), [push, dismiss]);
  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        role="region"
        aria-label="Notifications"
        className="v2-portal pointer-events-none fixed inset-x-0 z-40 mx-auto flex w-full max-w-[28rem] flex-col gap-2 px-3"
        style={{ bottom: 'calc(5rem + env(safe-area-inset-bottom))' }}
      >
        {toasts.map((t) => (
          <ToastView key={t.id} toast={t} onDismiss={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}
