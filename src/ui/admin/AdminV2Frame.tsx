'use client';

import { usePathname } from 'next/navigation';
import { Button as AntButton } from 'antd';
import type { ReactNode } from 'react';
import { DEFAULT_BRAND } from '@/config/brand';
import { useAuth } from '@/context/AuthContext';
import { AccountMenu, AdminShell, AppShell, Button, ToastProvider, uiSettings, useUiSettings, type AdminGroup, type NavItem } from '@/ui/v2';
import { isV2AdminRoute } from './routes';
import './admin.css';

const NAV: Omit<NavItem, 'current'>[] = [
  { href: '/admin', label: 'Dashboard', icon: 'chart' },
  { href: '/admin/jobs', label: 'Jobs', icon: 'queue' },
  { href: '/admin/credits', label: 'Credits', icon: 'coin' },
  { href: '/admin/users', label: 'Users', icon: 'people' },
];

export function adminGroups(pathname: string): AdminGroup[] {
  const cur = (href: string) => pathname === href || (href !== '/admin' && pathname.startsWith(`${href}/`));
  const g = (title: string, items: { href: string; label: string; icon: AdminGroup['items'][number]['icon'] }[]): AdminGroup => ({ title, items: items.map((i) => ({ ...i, current: cur(i.href) })) });
  return [
    g('Overview', [{ href: '/admin', label: 'Dashboard', icon: 'chart' }]),
    g('Operations', [
      { href: '/admin/jobs', label: 'Uploads and jobs', icon: 'queue' },
      { href: '/admin/feedback', label: 'Reviews and feedback', icon: 'wave' },
    ]),
    g('Money', [{ href: '/admin/credits', label: 'Credits ledger', icon: 'coin' }]),
    g('People', [
      { href: '/admin/users', label: 'Users', icon: 'people' },
      { href: '/admin/schools', label: 'Schools', icon: 'people' },
    ]),
    g('Content', [{ href: '/admin/papers', label: 'Papers and schemes', icon: 'doc' }]),
    g('System', [{ href: '/admin/settings', label: 'Settings', icon: 'settings' }]),
  ];
}

/** Admin chrome for the v2 screens: app shell (rail or tab bar) around the grouped sidebar / pill tabs. */
export function AdminV2Frame({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? '/admin';
  const { logout } = useAuth();
  const items: NavItem[] = NAV.map((n) => ({ ...n, current: pathname === n.href }));
  return (
    <ToastProvider>
      <AppShell
        brandName={`${DEFAULT_BRAND.name} Admin`}
        items={items}
        account={
          <AccountMenu name="Account">
            <Button variant="quiet" className="justify-start" onClick={() => uiSettings.setV2(false)}>
              Use the old design
            </Button>
            <Button variant="quiet" className="justify-start" onClick={logout}>
              Sign out
            </Button>
          </AccountMenu>
        }
      >
        <AdminShell groups={adminGroups(pathname)}>
          <div className="adm-page">{children}</div>
        </AdminShell>
      </AppShell>
    </ToastProvider>
  );
}

/** Used by app/admin/layout.tsx: v2 frame when the flag is on and the route has a v2 screen, nothing otherwise. */
export function AdminGate({ children }: { children: ReactNode }) {
  const s = useUiSettings();
  const pathname = usePathname();
  if (s.v2 && isV2AdminRoute(pathname)) return <AdminV2Frame>{children}</AdminV2Frame>;
  return <>{children}</>;
}

/** New admin routes exist only in the new design; with the flag off they point the way instead of rendering unstyled. */
export function V2Only({ name, children }: { name: string; children: ReactNode }) {
  const s = useUiSettings();
  if (s.v2) return <>{children}</>;
  return (
    <div className="mx-auto max-w-xl p-8">
      <h1 className="mb-2 text-2xl font-bold">{name}</h1>
      <p className="mb-4">This page is part of the new design. Switch it on to use it.</p>
      <AntButton type="primary" onClick={() => uiSettings.setV2(true)}>
        Switch to the new design
      </AntButton>
    </div>
  );
}
