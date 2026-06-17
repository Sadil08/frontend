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
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};

export default ProtectedRoute;
