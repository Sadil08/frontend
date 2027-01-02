import type { Role } from '@/types';
import { homeFor } from '@/components/v2/home';

const KEY = 'community.returnTo';

/** Remember the page a visitor was on, so signing in brings them back to it. Only our own question and lesson pages. */
export function rememberReturn(path: string) {
  try {
    sessionStorage.setItem(KEY, path);
  } catch {
    /* private mode: they land on the usual home */
  }
}

export function afterSignIn(role: Role | undefined | null): string {
  try {
    const path = sessionStorage.getItem(KEY);
    sessionStorage.removeItem(KEY);
    if (path && /^\/(questions(\/(\d+|ask))?|lessons\/library\/[a-z0-9-]+\/[a-z0-9-]+)$/.test(path)) return path;
  } catch {
    /* ignore */
  }
  return homeFor(role);
}
