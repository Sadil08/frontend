'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';

/** Routes that render their own v2 shell. As screens move to v2 they are added here (T-UI-4 and later). */
export const V2_SHELL_ROUTES = ['/dev/ui'];

export function usesV2Shell(pathname: string | null): boolean {
  return !!pathname && V2_SHELL_ROUTES.some((r) => pathname === r || pathname.startsWith(`${r}/`));
}

/** The answer workspace owns the whole screen (no header, rail or footer) when the new UI is on. */
export function isWorkspacePath(pathname: string | null): boolean {
  return !!pathname && /^\/my-papers\/[^/]+\/workspace\/?$/.test(pathname);
}

/** Wraps the old header and footer so v2-shell routes do not get two navigations. Everything else is untouched. */
export default function LegacyChrome({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  if (usesV2Shell(pathname)) return null;
  // hidden by CSS the moment <html data-ui="v2"> is set (before first paint), so there is no flash of the old header
  if (isWorkspacePath(pathname)) return <div className="v2-hide-when-on">{children}</div>;
  return <>{children}</>;
}
