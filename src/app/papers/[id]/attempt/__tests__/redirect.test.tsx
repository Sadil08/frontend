// @vitest-environment jsdom
import { render, waitFor } from '@testing-library/react';
import { vi, test, expect, beforeEach } from 'vitest';

const { replace, start, attemptPaper } = vi.hoisted(() => ({ replace: vi.fn(), start: vi.fn(), attemptPaper: vi.fn() }));
let query = 'bundleId=2';
vi.mock('next/navigation', () => ({
  useParams: () => ({ id: '9' }),
  useRouter: () => ({ replace, push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(query),
}));
vi.mock('@/services/bundleWorkService', () => ({ bundleWorkService: { start: (...a: unknown[]) => start(...a) } }));
vi.mock('@/services/paperService', () => ({ paperService: { attemptPaper: (...a: unknown[]) => attemptPaper(...a) } }));
vi.mock('@/components/v2student/legacy/StudentPage', () => ({ __esModule: true, default: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
vi.mock('@/ui/v2', async () => ({
  ...await vi.importActual<object>('@/ui/v2'),
  useToast: () => ({ push: vi.fn() }),
}));

import Page from '../page';

beforeEach(() => {
  vi.clearAllMocks();
  query = 'bundleId=2';
});

test('a bundle paper opens in the workspace, not the old answer screen', async () => {
  start.mockResolvedValue({ id: 13, status: 'READY' });
  render(<Page />);
  await waitFor(() => expect(replace).toHaveBeenCalledWith('/my-papers/13/workspace'));
  expect(start).toHaveBeenCalledWith(2, 9, 'bundle');
  expect(attemptPaper).not.toHaveBeenCalled();
});

test('a custom bundle paper opens in the workspace too', async () => {
  query = 'customBundleId=5';
  start.mockResolvedValue({ id: 31, status: 'READY' });
  render(<Page />);
  await waitFor(() => expect(replace).toHaveBeenCalledWith('/my-papers/31/workspace'));
  expect(start).toHaveBeenCalledWith(5, 9, 'custom');
  expect(attemptPaper).not.toHaveBeenCalled();
});
