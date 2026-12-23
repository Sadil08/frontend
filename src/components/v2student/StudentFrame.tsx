'use client';

import { useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import { AppShell, ToastProvider, type NavItem } from '@/ui/v2';
import { useAuth } from '@/context/AuthContext';
import { useBrand } from '@/config/brand';
import { translate, useI18n, type MessageKey } from '@/i18n';
import CreditChip from '@/components/credits/CreditChip';
import { useFeatures } from '@/services/featureService';
import { BOOTSTRAP_FORCED_SCRIPT } from '@/ui/v2/bootstrap';
import { StudentAccountMenu, StudentFooter } from './StudentChrome';
import './student.css';

export type StudentSection = 'start' | 'papers' | 'notes' | 'notebook' | 'credits' | 'bundles';
const english = (k: MessageKey) => translate('en', k);

/**
 * The student destinations, the same four on every student screen: Start, My uploads, Notes (the mistake notebook is inside Notes) and Bundles.
 * Credits are one tap away in the credit pill; Bundles, classes and feedback are in the account menu and footer;
 * leaderboard, progress, cart and custom bundles are reachable by URL only.
 */
export function studentNav(current: StudentSection | null, t: (k: MessageKey) => string = english): NavItem[] {
  const items: { key: StudentSection; href: string; label: string; icon: NavItem['icon'] }[] = [
    { key: 'start', href: '/start', label: t('nav.start'), icon: 'home' },
    { key: 'papers', href: '/my-papers', label: t('nav.uploads'), icon: 'doc' },
    { key: 'notes', href: '/notes', label: t('nav.notes'), icon: 'book' },
    { key: 'bundles', href: '/bundles', label: t('menu.bundles'), icon: 'queue' },
  ];
  return items.map(({ key, ...n }) => ({ ...n, current: key === current || (key === 'notes' && current === 'notebook') }));
}

/** Shell for every v2 student screen: rail / tab bar, credits, account menu with theme and sign out. */
export default function StudentFrame({ current, children }: { current: StudentSection | null; children: ReactNode }) {
  const brand = useBrand();
  const { beta } = useFeatures();
  const { logout, user } = useAuth();
  const router = useRouter();
  const { t } = useI18n();
  return (
    <ToastProvider>
      <script dangerouslySetInnerHTML={{ __html: BOOTSTRAP_FORCED_SCRIPT }} />
      <AppShell
        brandName={brand.name}
        items={studentNav(current, t)}
        account={
          <div className="flex items-center gap-2">
            {beta ? <span className="rounded-full border border-line bg-caution-soft px-2 py-0.5 text-step--1 font-semibold text-ink" title="Edify is still in testing. Things may change.">Beta</span> : null}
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
