'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import ProfileGate from '@/components/profile/ProfileGate';
import CreditChip from '@/components/credits/CreditChip';
import BetaBadge from '@/components/BetaBadge';
import { useBrand } from '@/config/brand';
import { useAuth } from '@/context/AuthContext';
import { translate, useI18n, type MessageKey } from '@/i18n';
import { StudentAccountMenu, StudentFooter } from '@/components/v2student/StudentChrome';
import { AppShell, type NavItem } from '@/ui/v2/AppShell';
import { ToastProvider } from '@/ui/v2/Toast';

const english = (k: MessageKey) => translate('en', k);

const STUDENT_ROLES = ['STUDENT', 'SCHOOL_STUDENT'];

/** The student destinations (UI-PLAN 4.1). Credits live on Start until the wallet screens are restyled. */
export function studentNav(pathname: string | null, t: (k: MessageKey) => string = english): NavItem[] {
  const at = (p: string) => !!pathname && (pathname === p || pathname.startsWith(`${p}/`));
  return [
    { href: '/start', label: t('nav.start'), icon: 'home', current: at('/start') },
    { href: '/my-papers', label: t('nav.uploads'), icon: 'doc', current: at('/my-papers') || at('/jobs') },
    { href: '/notes', label: t('nav.notes'), icon: 'book', current: at('/notes') || at('/notebook') },
    { href: '/bundles', label: t('menu.bundles'), icon: 'queue', current: at('/bundles') },
    { href: '/questions', label: t('nav.questions'), icon: 'info', current: at('/questions') },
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
  const { t } = useI18n();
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
      items={studentNav(pathname, t)}
      account={
        <div className="flex items-center gap-2">
          <BetaBadge />
<CreditChip />
          <StudentAccountMenu email={user?.email} role={user?.role} onSignOut={() => { logout(); router.push('/'); }} />
        </div>
      }
    >
      <ProfileGate />
      {children}
      <StudentFooter role={user?.role} />
    </AppShell>
    </ToastProvider>
  );
}
