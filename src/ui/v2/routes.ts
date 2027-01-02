/**
 * Which routes render the v2 look.
 *  - v2-first: landing, auth, about, legal and the audience pages. New screens built for the new identity, so they
 *    ignore the `ui=v2` flag (nothing old exists to protect) and always load the day/night tokens.
 *  - flow: the signed-in upload-and-mark screens (Start, My uploads, upload, paper, marking progress and review).
 *    Old screens stay as they are until the flag is on.
 */

const FIRST_EXACT = ['/', '/login', '/register', '/about', '/privacy', '/terms', '/refunds', '/contact', '/pricing', '/students', '/parents', '/teachers', '/try',
  '/features/past-paper-marking', '/features/notes', '/features/ai-video-explanations'];

/**
 * The remaining student-facing screens that used the old template (bundles, old paper bundles, cart, dashboard, account
 * recovery, classes, payment return). They were restyled to the new look with no old version kept, so they are v2-first too.
 * Leaderboard, progress, cart and custom bundles stay reachable by URL but are not in the new navigation (decision 5).
 */
const LEGACY_STUDENT_PREFIXES = [
  '/bundles', '/papers', '/cart', '/custom-bundles', '/dashboard', '/leaderboard', '/progress', '/feedback',
  '/notes', '/forgot-password', '/set-password', '/invite', '/unauthorized', '/student', '/payment', '/wallet', '/welcome', '/parent-consent', '/pay',
];

export function isV2LegacyStudentRoute(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  const p = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  return LEGACY_STUDENT_PREFIXES.some((r) => p === r || p.startsWith(`${r}/`));
}

/** Public content pages built on the public shell: the guides and every feature page (not just the three built demos). */
const CONTENT_PREFIXES = ['/guides', '/features', '/questions', '/lessons'];

export function isV2FirstRoute(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  const p = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  return FIRST_EXACT.includes(p) || isV2LegacyStudentRoute(p) || CONTENT_PREFIXES.some((r) => p === r || p.startsWith(`${r}/`));
}

const FLOW_PREFIXES = ['/start', '/my-papers', '/jobs'];

/** Flag-gated student flow routes. The workspace has its own shell and is deliberately not listed. */
export function isV2FlowRoute(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  if (/\/workspace\/?$/.test(pathname)) return false;
  return FLOW_PREFIXES.some((r) => pathname === r || pathname.startsWith(`${r}/`));
}

/**
 * Staff consoles: every /admin, /school and /teacher page. They always render the v2 look (tokens, day and night, the
 * staff shell), whether or not the `ui=v2` flag is set, so nothing staff-facing keeps the old header or the purple theme.
 * `/teachers` (the public landing) is a different route and is not matched.
 */
export function isStaffRoute(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  return /^\/(admin|school|teacher)(\/|$)/.test(pathname);
}
