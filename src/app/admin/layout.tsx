'use client';

import ProtectedRoute from '@/components/ProtectedRoute';
import { AdminGate } from '@/ui/admin/AdminV2Frame';
import { StaffBoot } from '@/ui/staff/StaffFrame';

// Guards every /admin/* page: logged-out visitors go to /login, other roles to /unauthorized.
// (UX only; each admin API call is authorized server-side.)
// Every admin page renders inside the v2 admin shell (no flag needed).
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <StaffBoot />
      <ProtectedRoute allowedRoles="ADMIN">
        <AdminGate>{children}</AdminGate>
      </ProtectedRoute>
    </>
  );
}
