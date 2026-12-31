'use client';

import type { ReactNode } from 'react';
import PublicShell from '@/components/v2/PublicShell';
import StudentShell from '@/components/v2/StudentShell';
import { ui } from '@/components/mypapers/ui';
import { useAuth } from '@/context/AuthContext';

/** A signed-in student keeps their own menu here; everyone else (and the server render) gets the public site frame. */
export default function QuestionsShell({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const page = <div className={ui.page}>{children}</div>;
  return user?.role === 'STUDENT' ? <StudentShell>{page}</StudentShell> : <PublicShell>{page}</PublicShell>;
}
