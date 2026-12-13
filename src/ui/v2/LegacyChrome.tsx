'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { isV2FirstRoute, isV2FlowRoute } from './routes';
import { useUiSettings } from './settings';

/** Routes that render their own v2 shell. As screens move to v2 they are added here (T-UI-4 and later). */
export const V2_SHELL_ROUTES = ['/dev/ui'];

export function usesV2Shell(pathname: string | null): boolean {
  return !!pathname && V2_SHELL_ROUTES.some((r) => pathname === r || pathname.startsWith(`${r}/`));
}

/**
 * Wraps the old header and footer so v2-shell routes do not get two navigations. Everything else is untouched.
 * v2-first routes (landing, auth, about, legal) always drop it; the signed-in flow routes drop it only with ui=v2.
 */
export default function LegacyChrome({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const v2 = useUiSettings().v2;
  return usesV2Shell(pathname) || isV2FirstRoute(pathname) || (v2 && isV2FlowRoute(pathname)) ? null : <>{children}</>;
}
