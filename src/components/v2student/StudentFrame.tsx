'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { AccountMenu, AppShell, ToastProvider, type NavItem } from '@/ui/v2';
import { useAuth } from '@/context/AuthContext';
import { useBrand } from '@/config/brand';
import { creditService } from '@/services/creditService';
import { CREDITS_CHANGED } from '@/components/credits/events';
import { BOOTSTRAP_FORCED_SCRIPT } from '@/ui/v2/bootstrap';
import { menuLinks } from './legacy/nav';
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

/** Credit balance pill for the top bar: number + word (never colour alone); amber with a word when it is zero. */
function CreditPill() {
  const [credits, setCredits] = useState<number | null>(null);
  useEffect(() => {
    let live = true;
    const load = () => creditService.getCredits().then((c) => live && setCredits(c.paperCredits)).catch(() => live && setCredits(null));
    void load();
    window.addEventListener(CREDITS_CHANGED, load);
    return () => {
      live = false;
      window.removeEventListener(CREDITS_CHANGED, load);
    };
  }, []);
  if (credits === null) return null;
  return (
    <Link
      href="/wallet"
      data-testid="credit-pill"
      className={`v2-focus v2-state inline-flex min-h-[44px] items-center rounded-t-pill border px-3 text-step--1 font-semibold ${credits > 0 ? 'border-line-strong bg-surface-sunken text-ink' : 'border-caution bg-caution-soft text-caution'}`}
    >
      {credits} {credits === 1 ? 'credit' : 'credits'}
      {credits === 0 ? <span className="v2-sr-only"> left, you need one to mark a paper</span> : null}
    </Link>
  );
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
            <CreditPill />
            <AccountMenu>
              {menuLinks(user?.role).map((l) => (
                <Link key={l.href} href={l.href} className="v2-focus v2-state flex min-h-[44px] items-center rounded-t-md px-3 text-step-0 font-semibold text-ink no-underline hover:bg-surface-sunken">
                  {l.label}
                </Link>
              ))}
              <button
                type="button"
                className="v2-focus v2-state min-h-[44px] rounded-t-md px-3 text-left text-step-0 font-semibold text-ink hover:bg-surface-sunken"
                onClick={() => {
                  logout();
                  router.replace('/login');
                }}
              >
                Sign out
              </button>
            </AccountMenu>
          </div>
        }
      >
        {children}
      </AppShell>
    </ToastProvider>
  );
}
