import { forwardRef, type AnchorHTMLAttributes, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { cx } from './cx';

export type ButtonVariant = 'primary' | 'secondary' | 'quiet' | 'danger';
export type ButtonSize = 'md' | 'lg';

const VARIANT: Record<ButtonVariant, string> = {
  primary: 'bg-accent text-accent-on hover:bg-accent-strong border border-transparent',
  secondary: 'bg-surface-raised text-ink border border-line-strong hover:bg-surface-sunken',
  quiet: 'bg-transparent text-accent border border-transparent hover:bg-accent-soft hover:text-accent-strong',
  // pen red is the "something is lost / failed" colour: outline only, never a decorative fill
  danger: 'bg-surface-raised text-pen border border-pen hover:bg-pen-soft',
};
const SIZE: Record<ButtonSize, string> = { md: 'min-h-[44px] px-4 text-step-0', lg: 'min-h-[48px] px-5 text-step-0' };

export function buttonClass(variant: ButtonVariant = 'primary', size: ButtonSize = 'md', extra?: string): string {
  return cx(
    'v2-focus v2-state inline-flex items-center justify-center gap-2 rounded-t-md font-semibold select-none',
    'disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:cursor-not-allowed aria-disabled:opacity-50',
    VARIANT[variant],
    SIZE[size],
    extra,
  );
}

interface Common {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** shows a text state and sets aria-busy; the button stays the same size */
  loading?: boolean;
  loadingLabel?: string;
  children: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, Common & ButtonHTMLAttributes<HTMLButtonElement>>(function Button(
  { variant = 'primary', size = 'md', loading, loadingLabel = 'Working', className, children, disabled, type = 'button', ...rest },
  ref,
) {
  return (
    <button ref={ref} type={type} disabled={disabled || loading} aria-busy={loading || undefined} className={buttonClass(variant, size, className)} {...rest}>
      {loading ? loadingLabel : children}
    </button>
  );
});

/** A link that looks like a button (same 44px target, same focus ring). */
export const ButtonLink = forwardRef<HTMLAnchorElement, Omit<Common, 'loading' | 'loadingLabel'> & AnchorHTMLAttributes<HTMLAnchorElement>>(function ButtonLink(
  { variant = 'primary', size = 'md', className, children, ...rest },
  ref,
) {
  return (
    <a ref={ref} className={buttonClass(variant, size, cx('no-underline', className))} {...rest}>
      {children}
    </a>
  );
});
