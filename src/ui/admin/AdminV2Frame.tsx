'use client';

import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { DEFAULT_BRAND } from '@/config/brand';
import { useAuth } from '@/context/AuthContext';
import { AccountMenu, AdminShell, AppShell, Button, ToastProvider, type AdminGroup, type NavItem } from '@/ui/v2';
import { StaffRoot } from '@/ui/staff/StaffFrame';
import './admin.css';

const NAV: Omit<NavItem, 'current'>[] = [
  { href: '/admin', label: 'Dashboard', icon: 'chart' },
  { href: '/admin/jobs', label: 'Jobs', icon: 'queue' },
  { href: '/admin/credits', label: 'Credits', icon: 'coin' },
  { href: '/admin/users', label: 'Users', icon: 'people' },
  { href: '/admin/papers', label: 'Papers', icon: 'doc' },
];

export function adminGroups(pathname: string): AdminGroup[] {
  const cur = (href: string) => pathname === href || (href !== '/admin' && pathname.startsWith(`${href}/`));
  const g = (title: string, items: { href: string; label: string; icon: AdminGroup['items'][number]['icon'] }[]): AdminGroup => ({ title, items: items.map((i) => ({ ...i, current: cur(i.href) })) });
  return [
    g('Overview', [
      { href: '/admin', label: 'Dashboard', icon: 'chart' },
      { href: '/admin/analytics', label: 'Analytics', icon: 'chart' },
    ]),
    g('Operations', [
      { href: '/admin/jobs', label: 'Uploads and jobs', icon: 'queue' },
      { href: '/admin/feedback', label: 'Reviews and feedback', icon: 'wave' },
    ]),
    g('Money', [
      { href: '/admin/credits', label: 'Credits ledger', icon: 'coin' },
      { href: '/admin/money', label: 'AI profit', icon: 'chart' },
      { href: '/admin/ai-credits', label: 'Credits and prices', icon: 'coin' },
    ]),
    g('People', [
      { href: '/admin/users', label: 'Users', icon: 'people' },
      { href: '/admin/schools', label: 'Schools', icon: 'people' },
    ]),
    g('Content', [
      { href: '/admin/papers', label: 'Papers and schemes', icon: 'doc' },
      { href: '/admin/exam-types', label: 'Exam types', icon: 'book' },
      { href: '/admin/subjects', label: 'Subjects', icon: 'book' },
      { href: '/admin/lessons', label: 'Lessons', icon: 'book' },
      { href: '/admin/import', label: 'Import papers', icon: 'queue' },
      { href: '/admin/batch-import', label: 'Batch import (old)', icon: 'queue' },
      { href: '/admin/bundles', label: 'Bundles', icon: 'doc' },
      { href: '/admin/custom-bundles', label: 'Custom bundles', icon: 'doc' },
    ]),
    g('System', [
      { href: '/admin/audit', label: 'Audit log', icon: 'doc' },
      { href: '/admin/chat-reports', label: 'Reported answers', icon: 'alert' },
      { href: '/admin/community', label: 'Reported questions', icon: 'alert' },
      { href: '/admin/settings', label: 'Settings', icon: 'settings' },
    ]),
  ];
}

/** Admin chrome for the v2 screens: app shell (rail or tab bar) around the grouped sidebar / pill tabs. */
export function AdminV2Frame({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? '/admin';
  const { logout } = useAuth();
  const items: NavItem[] = NAV.map((n) => ({ ...n, current: pathname === n.href }));
  return (
    <ToastProvider>
      <div className="adm-frame">
      <AppShell
        brandName={`${DEFAULT_BRAND.name} Admin`}
        items={items}
        account={
          <AccountMenu name="Account">
            <Button variant="quiet" className="justify-start" onClick={logout}>
              Sign out
            </Button>
          </AccountMenu>
        }
      >
        <AdminShell groups={adminGroups(pathname)}>
          <StaffRoot className="adm-page">{children}</StaffRoot>
        </AdminShell>
      </AppShell>
      </div>
    </ToastProvider>
  );
}

/** Used by app/admin/layout.tsx: every admin page gets the v2 frame (no flag needed). */
export function AdminGate({ children }: { children: ReactNode }) {
  return <AdminV2Frame>{children}</AdminV2Frame>;
}

/** Kept for the screens that were written behind the flag: the frame is always on now, so this just renders its children. */
export function V2Only({ children }: { name: string; children: ReactNode }) {
  return <>{children}</>;
}
