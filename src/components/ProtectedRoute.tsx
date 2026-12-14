"use client";

import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';
import { useEffect, ReactNode } from 'react';
import { Role } from '@/types';

interface ProtectedRouteProps {
  children: ReactNode;
  /** Roles allowed to view this subtree. Accepts a single role or a list. */
  allowedRoles: Role | Role[];
}

/**
 * Client-side route guard (UX only — real authorization is enforced server-side on every API
 * call). Uses the AuthContext `loading` flag to distinguish "still loading the profile" from
 * "logged out", so a logged-out user is redirected instead of spinning forever.
 */
const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children, allowedRoles }) => {
  const { user, loading } = useAuth();
  const router = useRouter();
  const roles = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles];
  const authorized = !!user && roles.includes(user.role);

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace('/login');
    } else if (!roles.includes(user.role)) {
      router.replace('/unauthorized');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, loading, router]);

  if (loading || !authorized) {
    return (
      <div className="v2-app grid min-h-[100dvh] place-items-center p-6">
        <p role="status" className="text-step-0 text-ink-soft">Loading&hellip;</p>
      </div>
    );
  }

  return <>{children}</>;
};

export default ProtectedRoute;
