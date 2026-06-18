"use client";

import { ReactNode } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';

/** All /teacher/* routes are the TEACHER console (UX guard; API authz is server-side). */
export default function TeacherLayout({ children }: { children: ReactNode }) {
  return <ProtectedRoute allowedRoles="TEACHER">{children}</ProtectedRoute>;
}
