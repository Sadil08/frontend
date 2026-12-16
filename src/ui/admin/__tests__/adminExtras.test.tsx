// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/ui/v2';
import { adminOpsService } from '@/services/adminOpsService';
import { adminAiCreditsService, type AiCreditSettings } from '@/services/adminAiCreditsService';
import { AiCreditsScreen, parseCredits, parseMargin } from '../aiCredits';
import { AuditScreen, actionLabel } from '../audit';
import { CreditsScreen } from '../credits';
import { CostPanel } from '../panels';
import { calmCost, ledgerLine } from './fixtures';

vi.mock('@/services/adminOpsService', async (orig) => {
  const real = await orig<typeof import('@/services/adminOpsService')>();
  return { ...real, adminOpsService: { ledger: vi.fn(), ledgerCsv: vi.fn(), auditLog: vi.fn(), reconciliation: vi.fn() } };
});
vi.mock('@/services/adminAiCreditsService', async (orig) => {
  const real = await orig<typeof import('@/services/adminAiCreditsService')>();
  return { ...real, adminAiCreditsService: { settings: vi.fn(), setEnabled: vi.fn(), setMargin: vi.fn(), grant: vi.fn(), refund: vi.fn() } };
});
const ops = vi.mocked(adminOpsService);
const ai = vi.mocked(adminAiCreditsService);

const SETTINGS: AiCreditSettings = {
  marginPercent: 100,
  feePercent: 0,
  aiEnabled: true,
  creditValueMicros: 10_000,
  history: [{ marginPercent: 100, changedBy: 1, changedAt: '2026-12-10T09:00:00' }],
  spend: { todayMicros: 1_500_000, dailyLimitMicros: 3_000_000, monthMicros: 6_000_000, monthlyLimitMicros: 30_000_000 },
};

beforeEach(() => {
  vi.clearAllMocks();
  ai.settings.mockResolvedValue(SETTINGS);
});
afterEach(cleanup);
const withToasts = (ui: React.ReactElement) => render(<ToastProvider>{ui}</ToastProvider>);

describe('input rules match the server', () => {
  it('credits: 0.01 to 10,000 with at most two decimals', () => {
    expect(parseCredits('4.5').value).toBe(4.5);
    expect(parseCredits('10000').value).toBe(10000);
    expect(parseCredits('2001', 2000).error).toMatch(/2,000/); // the limit for a gift
    for (const bad of ['', '0', '0.001', '-3', '10001', 'abc', '1,5']) expect(parseCredits(bad).error).toBeTruthy();
  });
  it('margin: 0 to 500', () => {
    expect(parseMargin('0').value).toBe(0);
    expect(parseMargin('250.5').value).toBe(250.5);
    for (const bad of ['', '501', '-1', 'x']) expect(parseMargin(bad).error).toBeTruthy();
  });
});

describe('AI credits screen', () => {
  it('switches AI off only after asking', async () => {
    ai.setEnabled.mockResolvedValue({ ...SETTINGS, aiEnabled: false });
    withToasts(<AiCreditsScreen />);
    await userEvent.click(await screen.findByRole('button', { name: 'Switch AI off' }));
    expect(ai.setEnabled).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Switch off' }));
    await waitFor(() => expect(ai.setEnabled).toHaveBeenCalledWith(false));
  });
  it('shows the spend against both limits and the margin history', async () => {
    withToasts(<AiCreditsScreen />);
    expect(await screen.findByText(/100%/, { selector: 'strong' })).toBeTruthy();
    const meters = screen.getAllByRole('meter');
    expect(meters.map((m) => m.getAttribute('aria-valuenow'))).toEqual(['50', '20']);
    expect(screen.getByRole('list', { name: 'Margin history' })).toBeTruthy();
  });

  it('refuses a bad margin without calling the server, and saves a good one', async () => {
    ai.setMargin.mockResolvedValue({ ...SETTINGS, marginPercent: 150 });
    withToasts(<AiCreditsScreen />);
    await screen.findByText('Margin on AI charges');
    await userEvent.type(screen.getByLabelText('New margin (percent)'), '900');
    await userEvent.click(screen.getByRole('button', { name: 'Save margin' }));
    expect(screen.getByText('Enter a margin from 0 to 500 percent')).toBeTruthy();
    expect(ai.setMargin).not.toHaveBeenCalled();
    await userEvent.clear(screen.getByLabelText('New margin (percent)'));
    await userEvent.type(screen.getByLabelText('New margin (percent)'), '150');
    await userEvent.click(screen.getByRole('button', { name: 'Save margin' }));
    await waitFor(() => expect(ai.setMargin).toHaveBeenCalledWith(150));
  });

  it('a refund needs a reason, is reviewed first, and is sent once with one request id', async () => {
    ai.refund.mockResolvedValue({ taken: true, balance: 5.5 });
    withToasts(<AiCreditsScreen />);
    await screen.findByText('Take AI credits back');
    const form = screen.getByRole('form', { name: 'Take AI credits back' });
    const field = (n: string) => form.querySelector(`input[type]`) && (Array.from(form.querySelectorAll('input')).find((i) => i.labels?.[0]?.textContent?.startsWith(n)) as HTMLInputElement);
    await userEvent.type(field('Student email')!, 'kid@school.test');
    await userEvent.type(field('AI credits')!, '4.5');
    await userEvent.click(screen.getByRole('button', { name: 'Review and take back' }));
    expect(screen.getByText(/A reason is required/)).toBeTruthy();
    expect(ai.refund).not.toHaveBeenCalled();

    await userEvent.type(field('Reason')!, 'paid twice');
    await userEvent.click(screen.getByRole('button', { name: 'Review and take back' }));
    expect(screen.getByText(/Take these AI credits back\?/)).toBeTruthy();
    expect(ai.refund).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Take credits back' }));
    await waitFor(() => expect(ai.refund).toHaveBeenCalledTimes(1));
    const [sent, id] = ai.refund.mock.calls[0];
    expect(sent).toEqual({ email: 'kid@school.test', credits: 4.5, reason: 'paid twice' });
    expect(id).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('shows the server’s own sentence when a refund is refused', async () => {
    const { ApiError } = await import('@/services/apiErrors');
    ai.refund.mockRejectedValue(new ApiError('That user has fewer AI credits than that', 400));
    withToasts(<AiCreditsScreen />);
    await screen.findByText('Take AI credits back');
    const form = screen.getByRole('form', { name: 'Take AI credits back' });
    const inputs = Array.from(form.querySelectorAll('input')) as HTMLInputElement[];
    await userEvent.type(inputs[0], 'kid@school.test');
    await userEvent.type(inputs[1], '50');
    await userEvent.type(inputs[2], 'test');
    await userEvent.click(screen.getByRole('button', { name: 'Review and take back' }));
    await userEvent.click(screen.getByRole('button', { name: 'Take credits back' }));
    expect(await screen.findByText('That user has fewer AI credits than that')).toBeTruthy();
  });
});

describe('audit log screen', () => {
  it('lists actions with readable names, and filters by action', async () => {
    ops.auditLog.mockResolvedValue({
      content: [{ id: 1, adminUserId: 1, adminEmail: 'boss@edify.test', action: 'AI_REFUND', targetType: 'USER', targetId: '7', detail: '4.5 credits: paid twice', createdAt: '2026-12-15T10:00:00' }],
      page: 0, size: 20, totalElements: 1, totalPages: 1,
    });
    render(<AuditScreen />);
    expect(await screen.findByText('4.5 credits: paid twice')).toBeTruthy();
    expect(screen.getAllByText('AI credits taken back').length).toBeGreaterThan(0);
    expect(actionLabel('SOMETHING_NEW')).toBe('Something new');
    await userEvent.selectOptions(screen.getByLabelText('Action'), 'AI_GRANT');
    await userEvent.click(screen.getByRole('button', { name: 'Apply filters' }));
    await waitFor(() => expect(ops.auditLog).toHaveBeenLastCalledWith(expect.objectContaining({ action: 'AI_GRANT', page: 0 })));
  });
});

describe('audit log lines for every admin action', () => {
  it('shows where it came from, names the common ones, and folds a long detail away', async () => {
    const long = `POST /api/admin/papers {"name":"${'x'.repeat(300)}"}`;
    ops.auditLog.mockResolvedValue({
      content: [{ id: 2, adminUserId: 1, adminEmail: 'boss@edify.test', action: 'CREATE_ADMIN', targetType: 'ADMIN', targetId: '-', detail: long, ip: '203.0.113.9', createdAt: '2026-12-16T10:00:00' }],
      page: 0, size: 20, totalElements: 1, totalPages: 1,
    });
    render(<AuditScreen />);
    expect((await screen.findAllByText('203.0.113.9')).length).toBeGreaterThan(0);
    expect(screen.getAllByText('Admin account created').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Show all')[0].closest('details')?.textContent).toContain(long);
    await userEvent.selectOptions(screen.getByLabelText('Action'), 'VIEW_USERS');
  });
});

describe('cost by model and the full ledger export', () => {
  it('the cost panel lists each model, and copes with an older server without the split', () => {
    const { rerender } = render(<CostPanel cost={{ ...calmCost, perModel: [{ model: 'gemini-big', costMicros: 3_000_000, calls: 12 }, { model: 'tts-model', costMicros: 90_000, calls: 1 }] }} />);
    expect(screen.getByRole('list', { name: 'Cost by model' }).textContent).toMatch(/gemini-big.*\$3\.00.*12 calls/);
    expect(screen.getByText(/1 call\)/)).toBeTruthy();
    rerender(<CostPanel cost={calmCost} />);
    expect(screen.getByText('No model calls recorded yet.')).toBeTruthy();
  });

  it('“Export all matching” asks the server for the file with the current filters', async () => {
    ops.ledger.mockResolvedValue({ content: [ledgerLine], page: 0, size: 20, totalElements: 1, totalPages: 1 });
    ops.ledgerCsv.mockResolvedValue('id,userId\n311,7\n');
    URL.createObjectURL = vi.fn(() => 'blob:x');
    URL.revokeObjectURL = vi.fn();
    render(<CreditsScreen />);
    await screen.findByText('kid@school.test');
    await userEvent.click(screen.getByRole('button', { name: 'Export all matching (CSV)' }));
    await waitFor(() => expect(ops.ledgerCsv).toHaveBeenCalledWith({}));
    await waitFor(() => expect(URL.createObjectURL).toHaveBeenCalled());
  });
});
