// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/ui/v2';
import analyticsService from '@/services/analyticsService';
import { AnalyticsScreen, lastDays } from '../analytics';
import { toCsv } from '../csv';

vi.mock('@/services/analyticsService', () => ({
  default: { getOverview: vi.fn(), getUserAnalytics: vi.fn(), getDailyUserActivity: vi.fn(), getDailyRevenue: vi.fn(), getBundlePerformance: vi.fn(), getGeographicalStats: vi.fn(), getExtractionStats: vi.fn() },
}));
vi.mock('recharts', () => {
  const Empty = () => null;
  return { ResponsiveContainer: Empty, LineChart: Empty, Line: Empty, XAxis: Empty, YAxis: Empty, CartesianGrid: Empty, Tooltip: Empty };
});
const api = vi.mocked(analyticsService);

beforeEach(() => {
  vi.clearAllMocks();
  api.getOverview.mockResolvedValue({ totalUsers: 10, totalRevenue: 20, activeUsersToday: 5, totalCountries: 2 } as never);
  api.getUserAnalytics.mockResolvedValue({ content: [{ userId: 1, username: 'sam', email: 's@x.test', country: 'LK', totalSpent: 0, totalBundlesPurchased: 0, totalExtractions: 0, totalPaperAttempts: 0, averageScore: null }], totalElements: 1 } as never);
  api.getDailyUserActivity.mockResolvedValue([{ date: '2026-12-01', newRegistrations: 3, activeUsers: 2, totalLogins: 4 }]);
  api.getGeographicalStats.mockResolvedValue([
    { country: 'LK', userCount: 2, activeUsers: 1, revenue: 4, totalExtractions: 1 },
    { country: 'GB', userCount: 8, activeUsers: 3, revenue: 16, totalExtractions: 2 },
  ]);
});
afterEach(cleanup);

describe('analytics', () => {
  it('asks for activity in the chosen range and ranks countries', async () => {
    render(<ToastProvider><AnalyticsScreen /></ToastProvider>);
    expect((await screen.findAllByText('sam')).length).toBeGreaterThan(0);
    expect(screen.getByText('50.0% of users')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Last 7 days' }));
    const week = lastDays(7);
    expect(api.getDailyUserActivity).toHaveBeenLastCalledWith(week.startDate, week.endDate);
    await userEvent.click(screen.getByRole('radio', { name: 'Countries' }));
    const list = await screen.findByRole('list', { name: 'Top 10 countries by users' });
    expect(within(list).getAllByRole('listitem')[0].textContent).toContain('GB');
  });

  it('writes CSV that cannot run as a formula', () => {
    expect(toCsv([{ name: '=HYPERLINK("x")', n: -2 }])).toBe('"name","n"\n"\'=HYPERLINK(""x"")","-2"');
  });
});
