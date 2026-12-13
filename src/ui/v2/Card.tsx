import type { HTMLAttributes } from 'react';
import { cx } from './cx';

/** Flat card: fill + 1px border. Shadow only when it floats (elevated). */
export function Card({ elevated, className, ...rest }: HTMLAttributes<HTMLDivElement> & { elevated?: boolean }) {
  return <div className={cx('rounded-t-lg border border-line bg-surface-raised p-4 text-ink', elevated && 'shadow-t-1', className)} {...rest} />;
}
