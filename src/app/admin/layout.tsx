'use client';

import ProtectedRoute from '@/components/ProtectedRoute';

// Guards every /admin/* page: logged-out visitors go to /login, other roles to /unauthorized.
// (UX only; each admin API call is authorized server-side.)
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <ProtectedRoute allowedRoles="ADMIN">{children}</ProtectedRoute>;
}
