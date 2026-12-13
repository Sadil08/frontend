'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { isStaffRoute, isV2FirstRoute, isV2FlowRoute } from './routes';
import { isV2AdminRoute } from '@/ui/admin/routes';
import { useUiSettings } from './settings';

/** Routes that render their own v2 shell. As screens move to v2 they are added here (T-UI-4 and later). */
export const V2_SHELL_ROUTES = ['/dev/ui'];

/** Routes whose v2 screen exists but only shows while the ui=v2 flag is on (old screen otherwise): result, notebook, credits. */
export const V2_FLAG_ROUTES: RegExp[] = [/^\/jobs\/[^/]+\/?$/, /^\/notebook\/?$/, /^\/wallet\/?$/, /^\/payment\/(return|cancelled)\/?$/];

export function usesV2Shell(pathname: string | null, v2On = false): boolean {
  if (!pathname) return false;
  if (V2_SHELL_ROUTES.some((r) => pathname === r || pathname.startsWith(`${r}/`))) return true;
  return v2On && V2_FLAG_ROUTES.some((re) => re.test(pathname));
}

/** The answer workspace owns the whole screen (no header, rail or footer) when the new UI is on. */
export function isWorkspacePath(pathname: string | null): boolean {
  return !!pathname && /^\/my-papers\/[^/]+\/workspace\/?$/.test(pathname);
}

/**
 * Wraps the old header and footer so v2-shell routes do not get two navigations. Everything else is untouched.
 * v2-first routes (landing, auth, about, legal) always drop it; the signed-in flow routes drop it only with ui=v2.
 */
export default function LegacyChrome({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const v2On = useUiSettings().v2;
  if (usesV2Shell(pathname, v2On) || isV2FirstRoute(pathname) || isStaffRoute(pathname) || (v2On && (isV2FlowRoute(pathname) || isV2AdminRoute(pathname)))) return null;
  // hidden by CSS the moment <html data-ui="v2"> is set (before first paint), so there is no flash of the old header
  if (isWorkspacePath(pathname)) return <div className="v2-hide-when-on">{children}</div>;
  return <>{children}</>;
}
