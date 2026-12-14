'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { DEFAULT_BRAND } from '@/config/brand';
import { useAuth } from '@/context/AuthContext';
import { BOOTSTRAP_FORCED_SCRIPT } from '@/ui/v2/bootstrap';
import { AccountMenu, AppShell, Button, ToastProvider, type NavItem } from '@/ui/v2';
import { labelTables } from './enhance';
import './staff.css';

/** Runs while the HTML is parsed so Night loads as Night on staff routes even when the ui=v2 flag was never set. */
export function StaffBoot() {
  return <script dangerouslySetInnerHTML={{ __html: BOOTSTRAP_FORCED_SCRIPT }} />;
}

/**
 * Content root for every staff page: a named container (so tables and grids react to the space they are given, not to
 * the viewport), the `data-staff` marker that lets staff.css restyle antd pieces that render into portals, and the
 * observer that labels table cells for the card layout.
 */
export function StaffRoot({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    document.documentElement.setAttribute('data-staff', '');
    return () => document.documentElement.removeAttribute('data-staff');
  }, []);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let raf = 0;
    const run = () => {
      raf = 0;
      labelTables(el);
      // a staff page always has a document title: its heading, then the brand
      const h = el.querySelector('h1, h2, h3')?.textContent?.trim();
      if (h && !document.title.startsWith(h)) document.title = `${h} · ${DEFAULT_BRAND.name}`;
    };
    run();
    const mo = new MutationObserver(() => {
      if (!raf) raf = requestAnimationFrame(run);
    });
    mo.observe(el, { childList: true, subtree: true });
    return () => {
      mo.disconnect();
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);
  return (
    <div ref={ref} className={`stf-root ${className ?? ''}`} data-testid="staff-root">
      {children}
    </div>
  );
}

export type StaffRole = 'school' | 'teacher';
export const STAFF_NAV: Record<StaffRole, { brand: string; items: Omit<NavItem, 'current'>[] }> = {
  school: {
    brand: 'School',
    items: [
      { href: '/school', label: 'Overview', icon: 'home' },
      { href: '/school/classes', label: 'Classes', icon: 'people' },
      { href: '/school/teachers', label: 'Teachers', icon: 'user' },
      { href: '/school/papers', label: 'Papers', icon: 'doc' },
    ],
  },
  teacher: {
    brand: 'Teacher',
    items: [
      { href: '/teacher', label: 'Classes', icon: 'people' },
      { href: '/teacher/papers', label: 'Papers', icon: 'doc' },
    ],
  },
};

export function staffNav(role: StaffRole, pathname: string): NavItem[] {
  const items = STAFF_NAV[role].items;
  return items.map((n, i) => {
    const under = pathname === n.href || pathname.startsWith(`${n.href}/`);
    // the first item is the console home: current only on its own page (and on class pages for the teacher console)
    const current = i === 0 ? pathname === n.href || (role === 'teacher' && pathname.startsWith('/teacher/classes')) : under;
    return { ...n, current };
  });
}

/** School admin and teacher console chrome: the same app shell as the student and admin screens (rail / tab bar). */
export function StaffFrame({ role, children }: { role: StaffRole; children: ReactNode }) {
  const pathname = usePathname() ?? '/';
  const { logout } = useAuth();
  const items = staffNav(role, pathname);
  return (
    <ToastProvider>
      <AppShell
        brandName={`${DEFAULT_BRAND.name} ${STAFF_NAV[role].brand}`}
        items={items}
        account={
          <AccountMenu name="Account">
            <Button variant="quiet" className="justify-start" onClick={logout}>
              Sign out
            </Button>
          </AccountMenu>
        }
      >
        <StaffRoot className="stf-page">{children}</StaffRoot>
      </AppShell>
    </ToastProvider>
  );
}
