// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { adminMoneyService, type MoneyReport } from '@/services/adminMoneyService';
import { MoneyScreen, pct } from '../money';

vi.mock('@/services/adminMoneyService', async (orig) => {
  const real = await orig<typeof import('@/services/adminMoneyService')>();
  return { ...real, adminMoneyService: { report: vi.fn() } };
});
const svc = vi.mocked(adminMoneyService);

const REPORT: MoneyReport = {
  days: 30,
  creditValueMicros: 10000,
  feePercent: 3,
  targetMarginPercent: 100,
  totals: { creditsSpent: 500, revenueMicros: 5_000_000, aiCostMicros: 3_000_000, feesMicros: 150_000, profitMicros: 1_850_000, marginPercent: 62 },
  actions: [
    { name: 'Marking, lessons and coaching', uses: 4, creditsCharged: 400, revenueMicros: 4_000_000, costMicros: 1_000_000, profitMicros: 3_000_000, marginPercent: 300 },
    { name: 'Question and note videos', uses: 3, creditsCharged: 90, revenueMicros: 900_000, costMicros: 1_900_000, profitMicros: -1_000_000, marginPercent: -53 },
  ],
  byDay: [{ day: '2026-12-22', revenueMicros: 5_000_000, costMicros: 3_000_000, profitMicros: 2_000_000 }],
  topStudents: [{ userId: 21, creditsSpent: 300, costMicros: 2_000_000 }],
  sales: [{ currency: 'USD', orders: 2, amount: 11 }],
  notes: ['Revenue is credits spent at the credit value.'],
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('Money screen', () => {
  it('shows totals, flags actions under the target margin, and lists students by id', async () => {
    svc.report.mockResolvedValue(REPORT);
    render(<MoneyScreen />);
    expect(await screen.findByRole('table', { name: 'Money by action' })).toBeTruthy();
    expect(screen.getByText(/below target/, { selector: 'span' })).toBeTruthy();
    expect(screen.getAllByText(/Margin is below target/).length).toBeGreaterThan(0);
    expect(screen.getByText('#21')).toBeTruthy();
    expect(screen.getByText(/from 2 orders/)).toBeTruthy();
  });

  it('asks again for a different period', async () => {
    svc.report.mockResolvedValue(REPORT);
    render(<MoneyScreen />);
    await screen.findByRole('table', { name: 'Money by action' });
    await userEvent.selectOptions(screen.getByLabelText('Period'), '90');
    await waitFor(() => expect(svc.report).toHaveBeenLastCalledWith(90));
  });

  it('says so when there was no AI use', () => {
    expect(pct(null)).toBe('no AI use');
  });
});
