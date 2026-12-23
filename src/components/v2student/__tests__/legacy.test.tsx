// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const nav = vi.hoisted(() => ({ replace: vi.fn(), push: vi.fn(), path: '/dashboard' }));
const auth = vi.hoisted(() => ({ user: null as null | { email: string; role: string }, loading: false }));
const custom = vi.hoisted(() => ({ addPaper: vi.fn(), deleteBundle: vi.fn(), createBundle: vi.fn() }));

vi.mock('next/navigation', () => ({
  usePathname: () => nav.path,
  useRouter: () => ({ replace: nav.replace, push: nav.push }),
}));
vi.mock('@/context/AuthContext', () => ({ useAuth: () => ({ user: auth.user, loading: auth.loading, logout: vi.fn() }) }));
vi.mock('@/components/credits/CreditChip', () => ({ default: () => null }));
vi.mock('@/components/v2/PublicShell', () => ({ default: ({ children }: { children: React.ReactNode }) => <div data-testid="public-shell">{children}</div> }));
vi.mock('@/components/credits/CreditCheckout', () => ({ default: () => null }));
vi.mock('@/services/customBundleService', () => ({
  customBundleService: {
    getPricePerPaper: async () => 2,
    getMyDraft: async () => ({ id: 9, name: 'My pack', description: '', paperIds: [] }),
    addPaper: custom.addPaper,
    removePaper: vi.fn(),
    deleteBundle: custom.deleteBundle,
    createBundle: custom.createBundle,
  },
}));
vi.mock('@/services/paperService', () => ({
  paperService: {
    getPaper: async () => null,
    searchPapers: async () => ({ content: [{ id: 1, name: 'Algebra one', description: 'd', type: 'MCQ', totalMarks: 10, pastPaper: true }], totalElements: 1 }),
  },
}));

import CreateCustomBundlePage from '@/app/bundles/create-custom/page';
import { LeaderboardTable } from '@/components/LeaderboardTable';
import { PaperCard } from '@/components/PaperCard';
import { navLinks } from '@/components/headerLinks';
import { isV2FirstRoute, isV2LegacyStudentRoute } from '@/ui/v2/routes';
import { FilterChip, Pager, SelectField } from '../legacy/kit';
import { mainNav, menuLinks } from '../legacy/nav';
import StudentPage from '../legacy/StudentPage';

const student = { email: 'kid@example.test', role: 'STUDENT' };

beforeEach(() => {
  nav.path = '/dashboard';
  auth.user = student;
  auth.loading = false;
  nav.replace.mockClear();
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('legacy student routes', () => {
  it('are v2-first, and look-alike routes are not caught', () => {
    for (const p of ['/bundles', '/bundles/3/papers', '/papers/1/attempt', '/cart', '/custom-bundles/2', '/dashboard', '/leaderboard', '/progress', '/feedback', '/forgot-password', '/set-password', '/invite/accept', '/unauthorized', '/student', '/student/papers/1/attempt', '/payment/return', '/wallet', '/dashboard/']) {
      expect(isV2LegacyStudentRoute(p), p).toBe(true);
      expect(isV2FirstRoute(p), p).toBe(true);
    }
    for (const p of ['/admin', '/admin/papers', '/school/papers', '/teacher', '/bundlesx', '/students', '/my-papers', '/notebook', '/start', null]) {
      expect(isV2LegacyStudentRoute(p), String(p)).toBe(false);
    }
  });
});

describe('navigation by role', () => {
  it('has Start, My uploads, Notepads and Bundles in the main navigation', () => {
    const items = mainNav('/my-papers/4');
    expect(items.map((i) => i.label)).toEqual(['Start', 'My uploads', 'Notepads', 'Bundles']);
    expect(items.filter((i) => i.current).map((i) => i.label)).toEqual(['My uploads']);
  });
  it('offers Bundles to all, and classes, dashboard and feedback to students only', () => {
    for (const role of ['STUDENT', 'SCHOOL_STUDENT']) {
      expect(menuLinks(role).map((l) => l.href)).toEqual(['/bundles', '/dashboard', '/bundles/create-custom', '/cart', '/student', '/student/join', '/feedback', '/welcome']);
    }
    for (const role of ['ADMIN', 'TEACHER', 'SCHOOL_ADMIN', undefined]) expect(menuLinks(role).map((l) => l.href)).toEqual(['/bundles']);
    for (const role of ['STUDENT', 'ADMIN']) expect(menuLinks(role).map((l) => l.href).join()).not.toMatch(/leaderboard|progress/);
  });
  it('old header links stay the same per role', () => {
    expect(navLinks(null).map((l) => l.href)).toEqual(['/', '/bundles']);
    expect(navLinks('TEACHER').map((l) => l.href)).toEqual(['/', '/teacher', '/teacher/papers']);
    expect(navLinks('SCHOOL_STUDENT').find((l) => l.href === '/dashboard')?.label).toBe('My Papers');
    expect(navLinks('STUDENT').find((l) => l.href === '/dashboard')?.label).toBe('Dashboard');
  });
});

describe('StudentPage', () => {
  const page = (props: Partial<React.ComponentProps<typeof StudentPage>> = {}) => render(<StudentPage {...props}><h1>Inside</h1></StudentPage>);

  it('gives a student the shell, the main destinations and a footer', () => {
    page();
    expect(screen.getByRole('heading', { level: 1, name: 'Inside' })).toBeTruthy();
    expect(screen.getAllByRole('link', { name: /My uploads/ }).length).toBeGreaterThan(0);
    expect(within(screen.getByTestId('student-footer')).getByRole('link', { name: 'Bundles' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Account/ })).toBeTruthy();
  });
  it('sends a signed-out visitor to login and shows nothing of the page', () => {
    auth.user = null;
    page();
    expect(nav.replace).toHaveBeenCalledWith('/login');
    expect(screen.queryByRole('heading', { name: 'Inside' })).toBeNull();
    expect(screen.getByRole('status').textContent).toContain('Loading');
  });
  it('sends other roles, and students outside the allowed list, to unauthorized', () => {
    auth.user = { email: 't@example.test', role: 'TEACHER' };
    page();
    expect(nav.replace).toHaveBeenCalledWith('/unauthorized');
    cleanup();
    nav.replace.mockClear();
    auth.user = student;
    page({ roles: ['SCHOOL_STUDENT'] });
    expect(nav.replace).toHaveBeenCalledWith('/unauthorized');
  });
  it('shows public pages in the public shell to signed-out visitors', () => {
    auth.user = null;
    page({ access: 'any' });
    expect(screen.getByTestId('public-shell')).toBeTruthy();
    expect(nav.replace).not.toHaveBeenCalled();
  });
});

describe('kit and shared components', () => {
  it('Pager hides for one page, and names its buttons', () => {
    const onPage = vi.fn();
    const { container, rerender } = render(<Pager page={0} pageSize={10} total={5} onPage={onPage} />);
    expect(container.innerHTML).toBe('');
    rerender(<Pager page={0} pageSize={10} total={25} onPage={onPage} />);
    expect((screen.getByRole('button', { name: /^Previous ?page$/ }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: /^Next ?page$/ }));
    expect(onPage).toHaveBeenCalledWith(1);
    expect(screen.getByText('Page 1 of 3')).toBeTruthy();
  });
  it('SelectField is labelled and FilterChip has a named remove button', () => {
    const onRemove = vi.fn();
    render(
      <>
        <SelectField label="Subject" options={[{ value: 1, label: 'Maths' }]} />
        <FilterChip label="Maths" onRemove={onRemove} />
      </>,
    );
    expect(screen.getByRole('combobox', { name: 'Subject' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Remove filter Maths' }));
    expect(onRemove).toHaveBeenCalled();
  });
  it('LeaderboardTable marks your row with a word and sorts by score', () => {
    const entry = (rank: number, marks: number, me = false) => ({ rank, userId: rank, studentName: `S${rank}`, marks, timeTaken: rank, paperTotalMarks: 100, isCurrentUser: me });
    render(<LeaderboardTable entries={[entry(1, 90), entry(2, 50, true)]} />);
    expect(screen.getByText('You')).toBeTruthy();
    const rank = screen.getByRole('columnheader', { name: /Rank/ });
    expect(rank.getAttribute('aria-sort')).toBe('ascending');
    const score = screen.getByRole('button', { name: /Score/ });
    score.focus();
    fireEvent.click(score);
    fireEvent.click(score);
    expect(document.activeElement).toBe(score);
    const rows = screen.getAllByRole('row').slice(1);
    expect(rows[0].textContent).toContain('S2');
  });
  it('PaperCard buttons name the paper', () => {
    const paper = { id: 3, name: 'Forces', description: '', type: 'ESSAY', totalMarks: 20 } as never;
    render(<PaperCard paper={paper} hasAttempted attemptsRemaining={1} maxAttempts={2} />);
    expect(screen.getByRole('button', { name: /^Retry paper ?: Forces$/ })).toBeTruthy();
    expect(screen.getByRole('link', { name: /^History ?of Forces$/ }).getAttribute('href')).toBe('/papers/3/past-attempts');
    expect(screen.getByRole('link', { name: /^Leaderboard ?for Forces$/ })).toBeTruthy();
  });
});

describe('bundle builder', () => {
  it('lists papers with labelled controls, adds through the service and confirms before deleting', async () => {
    nav.path = '/bundles/create-custom';
    custom.addPaper.mockResolvedValue({ id: 9, name: 'My pack', paperIds: [1] });
    custom.deleteBundle.mockResolvedValue(undefined);
    render(<CreateCustomBundlePage />);
    const add = await screen.findByRole('button', { name: 'Add Algebra one' }, { timeout: 3000 });
    expect(screen.getByRole('searchbox', { name: 'Search papers' })).toBeTruthy();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect((screen.getByRole('button', { name: 'Select papers to continue' }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(add);
    await screen.findByRole('button', { name: 'Remove Algebra one' });
    expect(custom.addPaper).toHaveBeenCalledWith(9, 1);
    fireEvent.click(screen.getByRole('button', { name: 'Delete draft' }));
    expect(custom.deleteBundle).not.toHaveBeenCalled();
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete draft' }));
    await waitFor(() => expect(custom.deleteBundle).toHaveBeenCalledWith(9));
  });
});

/** The restyled pages must not slide back to the old template (purple/palette classes, antd widgets in the page itself). */
describe('restyled student pages', () => {
  const dirs = ['bundles', 'cart', 'custom-bundles', 'dashboard', 'leaderboard', 'progress', 'feedback', 'forgot-password', 'set-password', 'invite', 'unauthorized', 'student', 'papers', 'payment', 'wallet'];
  const walk = (d: string): string[] => readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? walk(join(d, n)) : n.endsWith('.tsx') ? [join(d, n)] : []));
  const files = dirs.flatMap((d) => walk(join(process.cwd(), 'src/app', d)));
  const components = ['AttemptHistory', 'AttemptResults', 'AttemptStatusBanner', 'BundleCard', 'BundleFilters', 'CustomBundleCard', 'ExtraAttemptsModal', 'Footer', 'FullPaper', 'Header', 'ImageLightbox', 'LeaderboardTable', 'PaperCard', 'PublicBundleCard', 'PublicCustomBundleCard', 'QuestionReview', 'ResultsCard']
    .map((c) => join(process.cwd(), 'src/components', `${c}.tsx`));

  it('use no old palette classes or gradients', () => {
    expect(files.length).toBeGreaterThan(20);
    const bad: string[] = [];
    for (const f of [...files, ...components]) {
      const m = readFileSync(f, 'utf8').match(/\b(?:bg|text|border|ring|from|to|via)-(?:gray|slate|blue|red|green|yellow|amber|indigo|purple|violet|pink|emerald|primary|secondary)-\d|bg-gradient|linear-gradient/);
      if (m) bad.push(`${f}: ${m[0]}`);
    }
    expect(bad).toEqual([]);
  });
});

describe('marks are said to be AI-made (audit AIG-8)', () => {
  it('both result screens say AI marking can be wrong', () => {
    for (const f of ['src/components/AttemptResults.tsx', 'src/components/jobs/v2/ResultV2.tsx']) {
      expect(readFileSync(join(process.cwd(), f), 'utf8')).toContain('AI marking can be wrong');
    }
  });
});
