/** Admin routes that have a v2 screen. Under the ui=v2 flag only these get the v2 shell; every other /admin page keeps its old look. */
export const V2_ADMIN_ROUTES = ['/admin', '/admin/jobs', '/admin/credits', '/admin/users', '/admin/schools', '/admin/feedback'] as const;

export function isV2AdminRoute(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  const p = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  return (V2_ADMIN_ROUTES as readonly string[]).includes(p);
}
