'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { homeFor } from '../home';

/** Signed-in visitors go straight to their home. Client-side only, so the landing page itself stays static and indexable. */
export default function RedirectIfSignedIn() {
  const { user, loading } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (!loading && user) router.replace(homeFor(user.role));
  }, [loading, user, router]);
  return null;
}
