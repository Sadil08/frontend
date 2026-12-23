'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import PublicShell from '@/components/v2/PublicShell';
import V2First from '@/components/v2/V2First';
import ProfileGate from '@/components/profile/ProfileGate';
import CreditChip from '@/components/credits/CreditChip';
import BetaBadge from '@/components/BetaBadge';
import { useBrand } from '@/config/brand';
import { useAuth } from '@/context/AuthContext';
import { AppShell, ToastProvider } from '@/ui/v2';
import { BOOTSTRAP_FORCED_SCRIPT } from '@/ui/v2/bootstrap';
import { cx } from '@/ui/v2/cx';
import { isStudentRole, mainNav } from './nav';
import { StudentAccountMenu, StudentFooter } from '../StudentChrome';
import './legacy.css';

function Loading() {
  return (
    <V2First className="grid place-items-center p-6">
      <p role="status" className="text-step-0 text-ink-soft">Loading&hellip;</p>
    </V2First>
  );
}

/**
 * One frame for every restyled student screen. Always the new look (no flag), like the landing and login pages.
 *  - access "student": signed-out visitors go to /login, other roles to /unauthorized (same rule as ProtectedRoute).
 *  - access "any": public pages that also work signed in (bundles, account recovery). Students get the signed-in shell,
 *    everyone else the public shell.
 * `roles` narrows the guard further. `width="narrow"` centres a single card (forms, status pages).
 */
export default function StudentPage({ access = 'student', width = 'wide', roles, children }: { access?: 'student' | 'any'; width?: 'wide' | 'narrow'; roles?: string[]; children: ReactNode }) {
  const brand = useBrand();
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading, logout } = useAuth();
  const student = isStudentRole(user?.role);
  /** a page can narrow the guard further (class papers are for SCHOOL_STUDENT only) */
  const allowed = student && (!roles || roles.includes(user?.role ?? ''));

  useEffect(() => {
    if (loading || access !== 'student') return;
    if (!user) router.replace('/login');
    else if (!allowed) router.replace('/unauthorized');
  }, [loading, access, user, allowed, router]);

  if (loading || (access === 'student' && !allowed)) return <Loading />;

  const body = <div className={cx('mx-auto w-full min-w-0', width === 'narrow' && 'max-w-[480px]')}>{children}</div>;

  if (!student) {
    // signed out, or another role looking at a public page
    return (
      <PublicShell compact>
        <ToastProvider>
          <div className="mx-auto w-full max-w-[1200px] px-[14px] py-8 md:px-6 md:py-10 lg:px-8">{body}</div>
        </ToastProvider>
      </PublicShell>
    );
  }

  return (
    <ToastProvider>
      <script dangerouslySetInnerHTML={{ __html: BOOTSTRAP_FORCED_SCRIPT }} />
      <AppShell
        brandName={brand.name}
        items={mainNav(pathname)}
        account={
          <div className="flex items-center gap-2">
            <BetaBadge />
<CreditChip />
            <StudentAccountMenu email={user?.email} role={user?.role} onSignOut={() => { logout(); router.push('/'); }} />
          </div>
        }
      >
        <ProfileGate />
        {body}
        <StudentFooter role={user?.role} />
      </AppShell>
    </ToastProvider>
  );
}
