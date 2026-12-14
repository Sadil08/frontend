import Link from 'next/link';
import type { ComponentProps } from 'react';
import { buttonClass, type ButtonSize, type ButtonVariant } from '@/ui/v2/Button';
import { cx } from '@/ui/v2/cx';

/** Same look as ButtonLink, but navigates inside the app (next/link), so no full page reload. */
export function LinkButton({ variant = 'primary', size = 'md', className, ...rest }: ComponentProps<typeof Link> & { variant?: ButtonVariant; size?: ButtonSize }) {
  return <Link className={buttonClass(variant, size, cx('no-underline', className))} {...rest} />;
}
