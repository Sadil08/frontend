'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import PublicShell from '@/components/v2/PublicShell';
import V2First from '@/components/v2/V2First';
import CreditChip from '@/components/credits/CreditChip';
import { useBrand } from '@/config/brand';
import { useAuth } from '@/context/AuthContext';
import { AccountMenu, AppShell, ToastProvider } from '@/ui/v2';
import { BOOTSTRAP_FORCED_SCRIPT } from '@/ui/v2/bootstrap';
import { cx } from '@/ui/v2/cx';
import { isStudentRole, mainNav, menuLinks } from './nav';
import './legacy.css';

const MENU_LINK = 'v2-focus v2-state flex min-h-[44px] items-center rounded-t-md px-3 text-step-0 font-semibold text-ink no-underline hover:bg-surface-sunken';

/** Footer inside the signed-in shell: the places that are not in the main navigation. */
export function StudentFooter({ role }: { role: string | undefined }) {
  const links = [...menuLinks(role), { href: '/privacy', label: 'Privacy' }, { href: '/terms', label: 'Terms' }];
  return (
    <footer className="mt-12 border-t border-line pt-4" data-testid="student-footer">
      <nav aria-label="More" className="flex flex-wrap">
        {links.map((l) => (
          <Link key={l.href} href={l.href} className="v2-focus v2-state inline-flex min-h-[44px] items-center rounded-t-md px-3 text-step--1 font-semibold text-ink-soft no-underline hover:bg-surface-sunken hover:text-ink">
            {l.label}
          </Link>
        ))}
      </nav>
    </footer>
  );
}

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
            <CreditChip />
            <AccountMenu name="Account">
              <p className="break-words px-3 text-step--1 text-ink-soft">{user?.email}</p>
              {menuLinks(user?.role).map((l) => (
                <Link key={l.href} href={l.href} className={MENU_LINK}>{l.label}</Link>
              ))}
              <button
                type="button"
                className={cx(MENU_LINK, 'w-full text-left')}
                onClick={() => {
                  logout();
                  router.push('/');
                }}
              >
                Sign out
              </button>
            </AccountMenu>
          </div>
        }
      >
        {body}
        <StudentFooter role={user?.role} />
      </AppShell>
    </ToastProvider>
  );
}
