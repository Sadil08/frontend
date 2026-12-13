'use client';

import { useAuth } from '@/context/AuthContext';
import { ButtonLink } from '@/ui/v2/Button';
import { homeFor } from './home';

/** "Sign in" for visitors, "Open app" once the session is known. Links, so it works without waiting for the profile. */
export default function HeaderAuthLink() {
  const { user, loading } = useAuth();
  if (!loading && user) return <ButtonLink variant="primary" href={homeFor(user.role)}>Open app</ButtonLink>;
  return <ButtonLink variant="secondary" href="/login">Sign in</ButtonLink>;
}
