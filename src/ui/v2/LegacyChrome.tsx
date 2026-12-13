'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';

/** Routes that render their own v2 shell. As screens move to v2 they are added here (T-UI-4 and later). */
export const V2_SHELL_ROUTES = ['/dev/ui'];

export function usesV2Shell(pathname: string | null): boolean {
  return !!pathname && V2_SHELL_ROUTES.some((r) => pathname === r || pathname.startsWith(`${r}/`));
}

/** Wraps the old header and footer so v2-shell routes do not get two navigations. Everything else is untouched. */
export default function LegacyChrome({ children }: { children: ReactNode }) {
  return usesV2Shell(usePathname()) ? null : <>{children}</>;
}
