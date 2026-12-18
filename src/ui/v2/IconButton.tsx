import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { cx } from './cx';

interface Props extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'aria-label' | 'children'> {
  /** required: an icon-only control has no other name */
  label: string;
  icon: ReactNode;
  pressed?: boolean;
  tone?: 'plain' | 'bordered';
}

export const IconButton = forwardRef<HTMLButtonElement, Props>(function IconButton({ label, icon, pressed, tone = 'plain', className, type = 'button', ...rest }, ref) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      className={cx(
        'v2-focus v2-state inline-flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-t-md text-ink-soft hover:bg-surface-sunken hover:text-ink',
        'aria-pressed:bg-accent-soft aria-pressed:text-accent',
        tone === 'bordered' && 'border border-line-strong bg-surface-raised',
        'disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...rest}
    >
      {icon}
    </button>
  );
});
