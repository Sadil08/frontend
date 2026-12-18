"use client";

import { ReactNode } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import { StaffBoot, StaffFrame } from '@/ui/staff/StaffFrame';

/** All /teacher/* routes are the TEACHER console (UX guard; API authz is server-side), inside the v2 staff shell. */
export default function TeacherLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <StaffBoot />
      <ProtectedRoute allowedRoles="TEACHER">
        <StaffFrame role="teacher">{children}</StaffFrame>
      </ProtectedRoute>
    </>
  );
}
