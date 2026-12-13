// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const auth = vi.hoisted(() => ({ user: null as null | { id: number; role: string }, loading: false, logout: vi.fn() }));
const nav = vi.hoisted(() => ({ path: '/school', replace: vi.fn() }));
vi.mock('@/context/AuthContext', () => ({ useAuth: () => auth }));
vi.mock('next/navigation', () => ({ usePathname: () => nav.path, useRouter: () => ({ replace: nav.replace }) }));
vi.mock('@/services/schoolService', () => ({
  schoolClassService: { list: vi.fn().mockResolvedValue([{ id: 1 }, { id: 2 }]) },
  schoolInviteService: { list: vi.fn().mockResolvedValue([{ id: 1 }]) },
  enrolmentReviewService: { list: vi.fn().mockResolvedValue([]) },
}));

import ProtectedRoute from '@/components/ProtectedRoute';
import { StaffFrame, staffNav } from '../StaffFrame';
import { labelTables } from '../enhance';
import { isStaffRoute } from '@/ui/v2/routes';
import { usesV2Shell } from '@/ui/v2/LegacyChrome';
import { adminGroups } from '@/ui/admin/AdminV2Frame';
import SchoolDashboard from '@/app/school/page';
import AdminSettingsPage from '@/app/admin/settings/page';
import TeacherDashboard from '@/app/teacher/page';

beforeEach(() => {
  auth.user = null;
  auth.loading = false;
  nav.replace.mockClear();
});
afterEach(cleanup);

describe('route classification', () => {
  it('every admin, school and teacher page is a staff route; the public /teachers landing is not', () => {
    for (const p of ['/admin', '/admin/papers/5/edit', '/school', '/school/classes/3', '/teacher', '/teacher/papers']) expect(isStaffRoute(p)).toBe(true);
    for (const p of ['/teachers', '/schools', '/administrator', '/', null]) expect(isStaffRoute(p as string | null)).toBe(false);
    expect(usesV2Shell('/admin', false)).toBe(false);
  });
  it('admin sidebar lists every remaining page and marks the current one', () => {
    const items = adminGroups('/admin/papers/9/edit').flatMap((g) => g.items);
    const hrefs = items.map((i) => i.href);
    for (const h of ['/admin/papers', '/admin/bundles', '/admin/custom-bundles', '/admin/analytics', '/admin/settings', '/admin/exam-types', '/admin/subjects', '/admin/lessons', '/admin/batch-import']) expect(hrefs).toContain(h);
    expect(items.filter((i) => i.current).map((i) => i.href)).toEqual(['/admin/papers']);
  });
  it('staff nav: console home is current only on itself (teacher also on class pages)', () => {
    expect(staffNav('school', '/school/classes/2').filter((n) => n.current).map((n) => n.href)).toEqual(['/school/classes']);
    expect(staffNav('school', '/school').filter((n) => n.current).map((n) => n.href)).toEqual(['/school']);
    expect(staffNav('teacher', '/teacher/classes/4').filter((n) => n.current).map((n) => n.href)).toEqual(['/teacher']);
    expect(staffNav('teacher', '/teacher/papers/1').filter((n) => n.current).map((n) => n.href)).toEqual(['/teacher/papers']);
  });
});

describe('role guards', () => {
  const ui = (role: 'SCHOOL_ADMIN' | 'TEACHER' | 'ADMIN') => (
    <ProtectedRoute allowedRoles={role}>
      <p>secret console</p>
    </ProtectedRoute>
  );
  it('logged out goes to /login and shows nothing', () => {
    render(ui('TEACHER'));
    expect(screen.queryByText('secret console')).toBeNull();
    expect(nav.replace).toHaveBeenCalledWith('/login');
  });
  it('a student is sent to /unauthorized from every console', () => {
    auth.user = { id: 1, role: 'STUDENT' };
    for (const r of ['SCHOOL_ADMIN', 'TEACHER', 'ADMIN'] as const) {
      nav.replace.mockClear();
      const { unmount } = render(ui(r));
      expect(screen.queryByText('secret console')).toBeNull();
      expect(nav.replace).toHaveBeenCalledWith('/unauthorized');
      unmount();
    }
  });
  it('a teacher cannot open the school console but can open their own', () => {
    auth.user = { id: 5, role: 'TEACHER' };
    render(ui('SCHOOL_ADMIN'));
    expect(nav.replace).toHaveBeenCalledWith('/unauthorized');
    cleanup();
    render(ui('TEACHER'));
    expect(screen.getByText('secret console')).toBeTruthy();
  });
});

describe('staff shell and pages (a11y labels)', () => {
  it('school frame has labelled navigation, a skip link and the current page marked', () => {
    nav.path = '/school/classes';
    render(
      <StaffFrame role="school">
        <h1>Classes</h1>
      </StaffFrame>,
    );
    expect(screen.getAllByRole('navigation', { name: /main/i }).length).toBeGreaterThan(0);
    expect(screen.getByText('Skip to content')).toBeTruthy();
    const current = document.querySelectorAll('[aria-current="page"]');
    expect(current.length).toBeGreaterThan(0);
    expect(document.querySelector('[data-testid=staff-root]')).not.toBeNull();
  });
  it('school dashboard renders tiles as links with the counts', async () => {
    nav.path = '/school';
    render(<SchoolDashboard />);
    expect(screen.getByRole('heading', { level: 1, name: 'School administration' })).toBeTruthy();
    expect((await screen.findByTestId('tile-Classes')).textContent).toBe('2');
    expect(screen.getByRole('link', { name: /Teacher invites/ }).getAttribute('href')).toBe('/school/teachers');
  });
  it('teacher dashboard shows the empty state as a labelled note', async () => {
    auth.user = { id: 5, role: 'TEACHER' };
    render(<TeacherDashboard />);
    expect(await screen.findByRole('note')).toBeTruthy();
    expect(screen.getByRole('heading', { level: 1, name: 'My classes' })).toBeTruthy();
  });
  it('admin settings keeps the wallet-disabled notice and has one h1 and labelled regions', () => {
    render(<AdminSettingsPage />);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('region', { name: /referral system/i })).toBeTruthy();
    expect(screen.getByText('Disabled')).toBeTruthy();
  });
});

describe('labelTables (cards under 600px need data-label)', () => {
  it('labels cells from the header, marks the first cell primary, skips admin kit tables and colspan rows', () => {
    document.body.innerHTML = `
      <table id="a"><thead><tr><th>Name</th><th>Role</th><th></th></tr></thead>
      <tbody><tr><td>Ann</td><td>Teacher</td><td><button>Edit</button></td></tr><tr><td colspan="3">Empty</td></tr></tbody></table>
      <table class="adm-table"><thead><tr><th>X</th></tr></thead><tbody><tr><td>1</td></tr></tbody></table>`;
    expect(labelTables(document.body)).toBe(1);
    const tds = document.querySelectorAll('#a tbody tr:first-child td');
    expect([...tds].map((t) => t.getAttribute('data-label'))).toEqual(['Name', 'Role', '']);
    expect(tds[0].getAttribute('data-primary')).toBe('true');
    expect(document.querySelector('#a tbody tr:nth-child(2) td')?.hasAttribute('data-label')).toBe(false);
    expect(document.querySelector('.adm-table')?.classList.contains('stf-cards')).toBe(false);
    expect(document.querySelector('.adm-table td')?.hasAttribute('data-label')).toBe(false);
  });
  it('is idempotent and reads a split antd header', () => {
    document.body.innerHTML = `<div class="ant-table"><div class="ant-table-header"><table><thead><tr><th>Paper</th><th>Score</th></tr></thead></table></div>
      <div class="ant-table-body"><table><tbody><tr><td>P1</td><td>5</td></tr></tbody></table></div></div>`;
    labelTables(document.body);
    labelTables(document.body);
    const cells = [...document.querySelectorAll('.ant-table-body td')].map((t) => t.getAttribute('data-label'));
    expect(cells).toEqual(['Paper', 'Score']);
  });
});

describe('staff code uses tokens only (no hex, rgb literals or palette classes)', () => {
  const roots = ['src/ui/staff', 'src/app/admin', 'src/app/school', 'src/app/teacher', 'src/components/school', 'src/components/admin'];
  const walk = (d: string): string[] =>
    readdirSync(d).flatMap((n) => {
      const p = join(d, n);
      if (statSync(p).isDirectory()) return n === '__tests__' ? [] : walk(p);
      return /\.(tsx?|css)$/.test(n) ? [p] : [];
    });
  it('finds none', () => {
    const bad: string[] = [];
    for (const f of roots.flatMap((r) => walk(join(process.cwd(), r)))) {
      const src = readFileSync(f, 'utf8').replace(/rgb\(var\(--[a-z0-9-]+\)(?:\s*\/\s*[0-9.]+)?\)/g, '');
      for (const re of [/#[0-9a-fA-F]{6}\b/, /\bhsla?\(/, /\brgba?\(\s*\d/, /\b(?:bg|text|border|ring|from|to|fill|stroke)-(?:gray|slate|zinc|neutral|stone|blue|red|green|yellow|amber|indigo|purple|violet|primary|secondary|success|warning|danger|white|black|orange|emerald|pink|cyan)\b/]) {
        const m = src.match(re);
        if (m) bad.push(`${f}: ${m[0]}`);
      }
    }
    expect(bad).toEqual([]);
  });
});
