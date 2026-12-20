// @vitest-environment jsdom
import { render, screen, waitFor, fireEvent, cleanup } from '@testing-library/react';
import { vi, test, expect, beforeEach, afterEach } from 'vitest';

const { list, start, push } = vi.hoisted(() => ({ list: vi.fn(), start: vi.fn(), push: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push, replace: vi.fn() }) }));
vi.mock('@/services/bundleWorkService', () => ({ bundleWorkService: { list: (...a: unknown[]) => list(...a), start: (...a: unknown[]) => start(...a) } }));
vi.mock('@/ui/v2', async () => ({ ...await vi.importActual<object>('@/ui/v2'), useToast: () => ({ push: vi.fn() }) }));

import BundleWorkList from '../BundleWorkList';

const paper = (id: number, name: string) => ({ paperId: id, name, totalMarks: 50, attemptsUsed: 0, maxAttempts: 2, current: null, marked: [] });

afterEach(cleanup);
beforeEach(() => {
  vi.clearAllMocks();
  list.mockResolvedValue({ items: [paper(1, 'Paper 11')], total: 30, page: 0, size: 12 });
});

test('asks the server for one page and pages on request', async () => {
  render(<BundleWorkList bundleId={7} />);
  await screen.findByText('Paper 11');
  expect(list).toHaveBeenCalledWith(7, { q: '', page: 0, size: 12 }, 'bundle');
  fireEvent.click(screen.getByRole('button', { name: /next/i }));
  await waitFor(() => expect(list).toHaveBeenLastCalledWith(7, { q: '', page: 1, size: 12 }, 'bundle'));
});

test('searching asks the server by name from the first page', async () => {
  render(<BundleWorkList bundleId={7} kind="custom" />);
  await screen.findByText('Paper 11');
  fireEvent.change(screen.getByLabelText(/search papers/i), { target: { value: ' w25 ' } });
  await waitFor(() => expect(list).toHaveBeenLastCalledWith(7, { q: 'w25', page: 0, size: 12 }, 'custom'));
});

test('a paper opens in the workspace', async () => {
  start.mockResolvedValue({ id: 40, status: 'READY' });
  render(<BundleWorkList bundleId={7} kind="custom" />);
  fireEvent.click(await screen.findByRole('button', { name: /start/i }));
  await waitFor(() => expect(push).toHaveBeenCalledWith('/my-papers/40/workspace'));
  expect(start).toHaveBeenCalledWith(7, 1, 'custom');
});
