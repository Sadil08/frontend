'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { homeFor } from '../home';

/** On the sign-in and register pages only: someone already signed in goes to their home. The public pages stay open to everyone. */
export default function RedirectIfSignedIn() {
  const { user, loading } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (!loading && user) router.replace(homeFor(user.role));
  }, [loading, user, router]);
  return null;
}
