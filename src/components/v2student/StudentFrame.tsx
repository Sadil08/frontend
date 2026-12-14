'use client';

import { useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import { AppShell, ToastProvider, type NavItem } from '@/ui/v2';
import { useAuth } from '@/context/AuthContext';
import { useBrand } from '@/config/brand';
import CreditChip from '@/components/credits/CreditChip';
import { BOOTSTRAP_FORCED_SCRIPT } from '@/ui/v2/bootstrap';
import { StudentAccountMenu, StudentFooter } from './StudentChrome';
import './student.css';

export type StudentSection = 'start' | 'papers' | 'notebook' | 'credits';

/**
 * The student destinations, the same three on every student screen (UI-PLAN 4.1, decision 5): Start, My uploads, Notebook.
 * Credits are one tap away in the credit pill; Bundles, classes and feedback are in the account menu and footer;
 * leaderboard, progress, cart and custom bundles are reachable by URL only.
 */
export function studentNav(current: StudentSection | null): NavItem[] {
  const items: { key: StudentSection; href: string; label: string; icon: NavItem['icon'] }[] = [
    { key: 'start', href: '/start', label: 'Start', icon: 'home' },
    { key: 'papers', href: '/my-papers', label: 'My uploads', icon: 'doc' },
    { key: 'notebook', href: '/notebook', label: 'Notebook', icon: 'book' },
  ];
  return items.map(({ key, ...n }) => ({ ...n, current: key === current }));
}

/** Shell for every v2 student screen: rail / tab bar, credits, account menu with theme and sign out. */
export default function StudentFrame({ current, children }: { current: StudentSection | null; children: ReactNode }) {
  const brand = useBrand();
  const { logout, user } = useAuth();
  const router = useRouter();
  return (
    <ToastProvider>
      <script dangerouslySetInnerHTML={{ __html: BOOTSTRAP_FORCED_SCRIPT }} />
      <AppShell
        brandName={brand.name}
        items={studentNav(current)}
        account={
          <div className="flex items-center gap-2">
            <CreditChip />
            <StudentAccountMenu email={user?.email} role={user?.role} onSignOut={() => { logout(); router.replace('/login'); }} />
          </div>
        }
      >
        {children}
        <StudentFooter role={user?.role} />
      </AppShell>
    </ToastProvider>
  );
}
