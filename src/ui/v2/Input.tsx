import { forwardRef, useId, type InputHTMLAttributes, type ReactNode } from 'react';
import { cx } from './cx';

interface Props extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  hint?: ReactNode;
  /** error text; sets aria-invalid and is announced via aria-describedby */
  error?: string;
}

/** Labelled text input. 16px text (no iOS zoom), 44px tall, border from line-strong (3:1) rather than line. */
export const Input = forwardRef<HTMLInputElement, Props>(function Input({ label, hint, error, id, className, ...rest }, ref) {
  const auto = useId();
  const fid = id ?? auto;
  const hintId = hint ? `${fid}-hint` : undefined;
  const errId = error ? `${fid}-err` : undefined;
  const describedBy = [hintId, errId, rest['aria-describedby']].filter(Boolean).join(' ') || undefined;
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label htmlFor={fid} className="text-step-0 font-semibold text-ink">
        {label}
      </label>
      <input
        ref={ref}
        id={fid}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cx(
          'v2-focus v2-state min-h-[44px] w-full min-w-0 rounded-t-sm border bg-surface-sunken px-3 text-[16px] text-ink placeholder:text-ink-faint',
          error ? 'border-pen' : 'border-line-strong',
          'disabled:cursor-not-allowed disabled:opacity-50',
          className,
        )}
        {...rest}
      />
      {hint ? (
        <p id={hintId} className="text-step--1 text-ink-soft">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errId} className="text-step--1 font-semibold text-pen">
          <span className="v2-sr-only">Error: </span>
          {error}
        </p>
      ) : null}
    </div>
  );
});
