"use client";

import { ReactNode } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';

/** All /school/* routes are the SCHOOL_ADMIN console (UX guard; API authz is server-side). */
export default function SchoolLayout({ children }: { children: ReactNode }) {
  return <ProtectedRoute allowedRoles="SCHOOL_ADMIN">{children}</ProtectedRoute>;
}
