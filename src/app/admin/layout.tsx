'use client';

import ProtectedRoute from '@/components/ProtectedRoute';
import { AdminGate } from '@/ui/admin/AdminV2Frame';

// Guards every /admin/* page: logged-out visitors go to /login, other roles to /unauthorized.
// (UX only; each admin API call is authorized server-side.)
// With the ui=v2 flag on, the screens that have a v2 design get the v2 admin shell; the rest keep their old look.
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <ProtectedRoute allowedRoles="ADMIN">
      <AdminGate>{children}</AdminGate>
    </ProtectedRoute>
  );
}
