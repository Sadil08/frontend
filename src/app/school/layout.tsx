"use client";

import { ReactNode } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import { StaffBoot, StaffFrame } from '@/ui/staff/StaffFrame';

/** All /school/* routes are the SCHOOL_ADMIN console (UX guard; API authz is server-side), inside the v2 staff shell. */
export default function SchoolLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <StaffBoot />
      <ProtectedRoute allowedRoles="SCHOOL_ADMIN">
        <StaffFrame role="school">{children}</StaffFrame>
      </ProtectedRoute>
    </>
  );
}
