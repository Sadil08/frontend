'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';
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

/** Wraps the old header and footer so v2-shell routes do not get two navigations. Everything else is untouched. */
export default function LegacyChrome({ children }: { children: ReactNode }) {
  const v2On = useUiSettings().v2;
  return usesV2Shell(usePathname(), v2On) ? null : <>{children}</>;
}
