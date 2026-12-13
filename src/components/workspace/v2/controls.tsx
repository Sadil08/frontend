'use client';

import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cx } from '@/ui/v2/cx';

/** Workspace controls are 48x48 CSS px (UI-PLAN 7.4: 48 in the workspace, 44 everywhere else). */
export const WS_TARGET = 48;

interface ToolProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'aria-label' | 'children'> {
  label: string;
  icon: ReactNode;
  pressed?: boolean;
  /** visible text next to the icon (keep short) */
  text?: string;
}

export function ToolButton({ label, icon, pressed, text, className, type = 'button', ...rest }: ToolProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      className={cx(
        'v2-focus v2-state inline-flex h-12 min-w-[48px] shrink-0 items-center justify-center gap-1.5 rounded-t-md border border-line-strong bg-surface-raised text-ink hover:bg-surface-sunken',
        text ? 'px-3 text-step--1 font-semibold' : 'w-12',
        'aria-pressed:border-accent aria-pressed:bg-accent aria-pressed:text-accent-on',
        'disabled:cursor-not-allowed disabled:opacity-40',
        className,
      )}
      {...rest}
    >
      {icon}
      {text ? <span>{text}</span> : null}
    </button>
  );
}

/** A labelled on/off switch row, 48px high. */
export function SwitchRow({ label, hint, checked, onChange, id }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void; id: string }) {
  return (
    <label htmlFor={id} className="flex min-h-[48px] cursor-pointer items-center justify-between gap-3 py-1 text-step-0">
      <span className="min-w-0">
        <span className="block font-semibold">{label}</span>
        {hint ? <span className="block text-step--1 text-ink-soft">{hint}</span> : null}
      </span>
      <input id={id} type="checkbox" role="switch" className="v2-focus h-6 w-6 shrink-0 accent-accent" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}
