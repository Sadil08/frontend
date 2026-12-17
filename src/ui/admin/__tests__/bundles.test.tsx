// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/ui/v2';
import { adminService } from '@/services/adminService';
import { customBundleService } from '@/services/customBundleService';
import { BundlesScreen, CustomBundlesScreen } from '../bundles';
import { UserDetailScreen } from '../userDetail';

vi.mock('@/services/adminService', () => ({
  adminService: {
    getBundles: vi.fn(), createBundle: vi.fn(), updateBundle: vi.fn(), deleteBundle: vi.fn(),
    getSubjects: vi.fn(), getLessons: vi.fn(), getExamTypes: vi.fn(),
    getUser: vi.fn(), getUserBundles: vi.fn(), getUserAttempts: vi.fn(), grantBundleAccess: vi.fn(), revokeBundleAccess: vi.fn(), updateAttemptLimit: vi.fn(),
    suspendUser: vi.fn(), reactivateUser: vi.fn(), signOutUser: vi.fn(),
  },
}));
vi.mock('@/services/customBundleService', () => ({
  customBundleService: { getPricePerPaper: vi.fn(), admin: { getPending: vi.fn(), getApproved: vi.fn(), approveBundle: vi.fn(), updatePrice: vi.fn() } },
}));
const api = vi.mocked(adminService);
const custom = vi.mocked(customBundleService);
const adminCustom = vi.mocked(customBundleService.admin);
const show = (ui: React.ReactElement) => render(<ToastProvider>{ui}</ToastProvider>);
const dialog = () => screen.getByRole('dialog');
const BUNDLE = { id: 1, name: 'Maths 2025', description: 'd', price: 5, type: 'ESSAY', examTypeId: 2, examTypeName: 'Edexcel', isPastPaper: true, stats: { totalPapers: 1, totalQuestions: 4, totalStudentsWithAccess: 0, totalAttempts: 0 } };

beforeEach(() => {
  vi.clearAllMocks();
  api.getBundles.mockResolvedValue([BUNDLE] as never);
  api.getSubjects.mockResolvedValue([]);
  api.getLessons.mockResolvedValue([]);
  api.getExamTypes.mockResolvedValue([{ id: 2, name: 'Edexcel' }]);
});
afterEach(cleanup);

describe('bundles', () => {
  it('requires the fields, then creates with numbers', async () => {
    api.createBundle.mockResolvedValue({} as never);
    show(<BundlesScreen />);
    await screen.findByText('Maths 2025');
    await userEvent.click(screen.getByRole('button', { name: 'Add bundle' }));
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Create bundle' }));
    expect(api.createBundle).not.toHaveBeenCalled();
    await userEvent.type(within(dialog()).getByLabelText('Name'), 'New');
    await userEvent.type(within(dialog()).getByLabelText('Price in dollars'), '7.5');
    await userEvent.selectOptions(within(dialog()).getByLabelText('Type'), 'MCQ');
    await userEvent.selectOptions(within(dialog()).getByLabelText('Exam type'), '2');
    await userEvent.type(within(dialog()).getByLabelText('Description'), 'About');
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Create bundle' }));
    expect(api.createBundle).toHaveBeenCalledWith(expect.objectContaining({ name: 'New', price: 7.5, type: 'MCQ', examTypeId: 2, isPastPaper: false }));
  });

  it('keeps every field when editing', async () => {
    api.updateBundle.mockResolvedValue({} as never);
    show(<BundlesScreen />);
    await userEvent.click(await screen.findByRole('button', { name: 'Edit Maths 2025' }));
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Save changes' }));
    expect(api.updateBundle).toHaveBeenCalledWith(1, expect.objectContaining({ price: 5, examTypeId: 2, isPastPaper: true }));
  });

  it('hides a bundle from the public shelf, and says so in the list', async () => {
    api.updateBundle.mockResolvedValue({} as never);
    show(<BundlesScreen />);
    await userEvent.click(await screen.findByRole('button', { name: 'Edit Maths 2025' }));
    await userEvent.click(within(dialog()).getByRole('checkbox', { name: /Hide from the public shelf/ }));
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Save changes' }));
    expect(api.updateBundle).toHaveBeenCalledWith(1, expect.objectContaining({ hidden: true }));
  });

  it('marks a hidden bundle in the list', async () => {
    api.getBundles.mockResolvedValue([{ ...BUNDLE, hidden: true }] as never);
    show(<BundlesScreen />);
    expect(await screen.findByText('Hidden')).toBeTruthy();
  });

  it('approves a bought custom bundle and saves a new price', async () => {
    custom.getPricePerPaper.mockResolvedValue(2);
    adminCustom.getPending.mockResolvedValue({ content: [{ id: 6, name: 'Mine', creatorName: 'Sam', paperIds: [1, 2], totalPrice: 4, status: 'PURCHASED' }], totalElements: 1 } as never);
    adminCustom.getApproved.mockResolvedValue({ content: [], totalElements: 0 } as never);
    adminCustom.approveBundle.mockResolvedValue(undefined as never);
    adminCustom.updatePrice.mockResolvedValue(undefined as never);
    show(<CustomBundlesScreen />);
    await userEvent.click(await screen.findByRole('button', { name: 'Approve Mine' }));
    expect(adminCustom.approveBundle).toHaveBeenCalledWith(6);
    const price = screen.getByLabelText('Price per paper in dollars');
    await userEvent.clear(price);
    await userEvent.type(price, '3');
    await userEvent.click(screen.getByRole('button', { name: 'Update price' }));
    expect(adminCustom.updatePrice).toHaveBeenCalledWith(3);
  });
});

describe('one user', () => {
  beforeEach(() => {
    api.getUser.mockResolvedValue({ id: 7, username: 'sam', email: 'sam@x.test', role: 'STUDENT', totalBundlesPurchased: 0, totalAttempts: 1, createdAt: '2026-12-01T00:00:00' } as never);
    api.getUserBundles.mockResolvedValue([]);
    api.getUserAttempts.mockResolvedValue([{ paperId: 4, paperName: 'P1', attemptsMade: 1, maxFreeAttempts: 2, remainingAttempts: 1 }] as never);
  });

  it('grants a bundle with a reason and changes a limit', async () => {
    api.grantBundleAccess.mockResolvedValue(undefined as never);
    api.updateAttemptLimit.mockResolvedValue(undefined as never);
    show(<UserDetailScreen userId={7} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Grant access' }));
    await userEvent.selectOptions(within(dialog()).getByLabelText('Bundle'), '1');
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Grant' }));
    expect(api.grantBundleAccess).not.toHaveBeenCalled();
    await userEvent.type(within(dialog()).getByLabelText('Reason'), 'Scholar');
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Grant' }));
    expect(api.grantBundleAccess).toHaveBeenCalledWith(7, { userId: 7, bundleId: 1, reason: 'Scholar' });
    await userEvent.click(await screen.findByRole('button', { name: 'Change limit for P1' }));
    const max = within(dialog()).getByLabelText('New maximum attempts');
    await userEvent.clear(max);
    await userEvent.type(max, '5');
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Save' }));
    expect(api.updateAttemptLimit).toHaveBeenCalledWith(7, 4, { userId: 7, paperId: 4, maxFreeAttempts: 5 });
  });

  it('suspends an account only with a reason', async () => {
    api.suspendUser.mockResolvedValue(undefined as never);
    show(<UserDetailScreen userId={7} />);
    expect(await screen.findByText('Active')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Suspend account' }));
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Suspend' }));
    expect(api.suspendUser).not.toHaveBeenCalled();
    expect(within(dialog()).getByText('Give a reason')).toBeTruthy();
    await userEvent.type(within(dialog()).getByLabelText('Reason'), ' abuse ');
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Suspend' }));
    expect(api.suspendUser).toHaveBeenCalledWith(7, 'abuse');
  });

  it('shows why an account is suspended and lets it back in, or signs someone out', async () => {
    api.getUser.mockResolvedValue({ id: 7, username: 'sam', email: 'sam@x.test', role: 'STUDENT', totalBundlesPurchased: 0, totalAttempts: 1, createdAt: '2026-12-01T00:00:00', suspendedAt: '2026-12-16T10:00:00', suspendedReason: 'spam' } as never);
    api.reactivateUser.mockResolvedValue(undefined as never);
    api.signOutUser.mockResolvedValue(undefined as never);
    show(<UserDetailScreen userId={7} />);
    expect(await screen.findByText('Suspended')).toBeTruthy();
    expect(screen.getByText(/spam/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Suspend account' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Reactivate account' }));
    await userEvent.type(within(dialog()).getByLabelText('Reason'), 'cleared');
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Reactivate' }));
    expect(api.reactivateUser).toHaveBeenCalledWith(7, 'cleared');
    await userEvent.click(await screen.findByRole('button', { name: 'Sign out everywhere' }));
    await userEvent.type(within(dialog()).getByLabelText('Reason'), 'lost phone');
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Sign out' }));
    expect(api.signOutUser).toHaveBeenCalledWith(7, 'lost phone');
  });
});
