'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { isV2AdminRoute } from '@/ui/admin/routes';
import { useUiSettings } from './settings';

/** Routes that render their own v2 shell. As screens move to v2 they are added here (T-UI-4 and later). */
export const V2_SHELL_ROUTES = ['/dev/ui'];

export function usesV2Shell(pathname: string | null): boolean {
  return !!pathname && V2_SHELL_ROUTES.some((r) => pathname === r || pathname.startsWith(`${r}/`));
}

/** Wraps the old header and footer so v2-shell routes do not get two navigations. Everything else is untouched. */
export default function LegacyChrome({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const v2 = useUiSettings().v2;
  // admin screens with a v2 design bring their own shell, but only while the ui=v2 flag is on
  return usesV2Shell(pathname) || (v2 && isV2AdminRoute(pathname)) ? null : <>{children}</>;
}
