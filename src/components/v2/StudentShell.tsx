'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import CreditChip from '@/components/credits/CreditChip';
import { useBrand } from '@/config/brand';
import { useAuth } from '@/context/AuthContext';
import { AccountMenu } from '@/ui/v2/AccountMenu';
import { AppShell, type NavItem } from '@/ui/v2/AppShell';
import { Button } from '@/ui/v2/Button';
import { ToastProvider } from '@/ui/v2/Toast';

const STUDENT_ROLES = ['STUDENT', 'SCHOOL_STUDENT'];

/** The student destinations (UI-PLAN 4.1). Credits live on Start until the wallet screens are restyled. */
export function studentNav(pathname: string | null): NavItem[] {
  const at = (p: string) => !!pathname && (pathname === p || pathname.startsWith(`${p}/`));
  return [
    { href: '/start', label: 'Start', icon: 'home', current: at('/start') },
    { href: '/my-papers', label: 'My uploads', icon: 'doc', current: at('/my-papers') || at('/jobs') },
    { href: '/notebook', label: 'Notebook', icon: 'book', current: at('/notebook') },
  ];
}

/**
 * Signed-in student frame for the v2 flow screens: guard (signed-out visitors go to /login), shell with rail on
 * wider shells and tab bar on phones, credit chip and the account menu (theme, motion, sign out).
 */
export default function StudentShell({ children }: { children: ReactNode }) {
  const brand = useBrand();
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading, logout } = useAuth();
  const allowed = !!user && STUDENT_ROLES.includes(user.role);

  useEffect(() => {
    if (loading) return;
    if (!user) router.replace('/login');
    else if (!allowed) router.replace('/unauthorized');
  }, [loading, user, allowed, router]);

  if (loading || !allowed) {
    return (
      <div className="v2-app grid min-h-[100dvh] place-items-center p-6">
        <p role="status" className="text-step-0 text-ink-soft">Loading your account&hellip;</p>
      </div>
    );
  }

  // ToastProvider: the result screen's "added to your notebook" toast (and any other v2 screen that toasts) needs it;
  // without it the page crashed with "useToast must be used inside <ToastProvider>" as soon as the why-panel rendered.
  return (
    <ToastProvider>
    <AppShell
      brandName={brand.name}
      items={studentNav(pathname)}
      account={
        <div className="flex items-center gap-2">
          <CreditChip />
          <AccountMenu name="Account">
            <p className="break-words text-step--1 text-ink-soft">{user?.email}</p>
            <Button
              variant="quiet"
              className="w-full justify-start"
              onClick={() => {
                logout();
                router.push('/');
              }}
            >
              Sign out
            </Button>
          </AccountMenu>
        </div>
      }
    >
      {children}
    </AppShell>
    </ToastProvider>
  );
}
