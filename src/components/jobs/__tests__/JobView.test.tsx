// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';

const get = vi.fn();
vi.mock('@/utils/apiClient', () => ({ default: { get: (...a: unknown[]) => get(...a), put: vi.fn(), post: vi.fn() } }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => '/' }));
vi.mock('../ReviewView', () => ({ default: () => <p>REVIEW SCREEN</p> }));
vi.mock('../ResultView', () => ({ default: () => <p>RESULT SCREEN</p> }));

import JobView from '../JobView';

const job = (over: Record<string, unknown>) => ({ data: { id: 'j1', kind: 'MARKING', paperId: 'p1', totalSteps: 6, createdAt: '', updatedAt: '', ...over } });
const flush = async (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

beforeEach(() => { vi.useFakeTimers(); get.mockReset(); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('JobView progress', () => {
  it('follows the job through steps with a live region, then shows the review screen', async () => {
    get
      .mockResolvedValueOnce(job({ state: 'RUNNING', step: 'READ_ANSWERS', stepIndex: 1 }))
      .mockResolvedValueOnce(job({ state: 'RUNNING', step: 'READ_ANSWERS', stepIndex: 1 }))
      .mockResolvedValue(job({ state: 'AWAITING_REVIEW', step: 'REVIEW', stepIndex: 2 }));
    render(<JobView jobId="j1" />);
    await flush(0);
    const live = screen.getByTestId('live-status');
    expect(live.getAttribute('aria-live')).toBe('polite');
    expect(live.textContent).toBe('Step 1 of 6: Reading your answers.');
    expect(document.querySelector('[data-step="READ_ANSWERS"]')?.getAttribute('data-status')).toBe('current');
    await flush(1500);
    expect(get).toHaveBeenCalledTimes(2);
    await flush(2000); // backed off: second wait is longer than the first
    expect(screen.getByText('REVIEW SCREEN')).toBeTruthy();
  });

  it('backs off between polls', async () => {
    get.mockResolvedValue(job({ state: 'RUNNING', stepIndex: 3 }));
    render(<JobView jobId="j1" />);
    await flush(0);
    expect(get).toHaveBeenCalledTimes(1);
    await flush(1500);
    expect(get).toHaveBeenCalledTimes(2);
    await flush(1500); // next wait is 1875ms, so nothing yet
    expect(get).toHaveBeenCalledTimes(2);
    await flush(400);
    expect(get).toHaveBeenCalledTimes(3);
  });

  it('stops polling on DONE and shows the result', async () => {
    get.mockResolvedValueOnce(job({ state: 'RUNNING', stepIndex: 5 })).mockResolvedValue(job({ state: 'DONE', stepIndex: 6 }));
    render(<JobView jobId="j1" />);
    await flush(2000);
    expect(screen.getByText('RESULT SCREEN')).toBeTruthy();
    const calls = get.mock.calls.length;
    await flush(60000);
    expect(get.mock.calls.length).toBe(calls);
  });

  it('shows a friendly failed state that says the credit was returned, and stops polling', async () => {
    get.mockResolvedValue(job({ state: 'FAILED', stepIndex: 4, error: 'boom' }));
    render(<JobView jobId="j1" />);
    await flush(0);
    const alert = screen.getByRole('alert');
    expect(alert.textContent).toMatch(/credit has been returned/);
    expect(alert.textContent).not.toMatch(/boom/);
    expect(document.querySelector('[data-step="MARK"]')?.getAttribute('data-status')).toBe('failed');
    expect(get).toHaveBeenCalledTimes(1);
  });

  it('resumes from the server state on a fresh mount (page refresh)', async () => {
    get.mockResolvedValue(job({ state: 'RUNNING', step: 'COACH', stepIndex: 6 }));
    render(<JobView jobId="j1" />);
    await flush(0);
    expect(screen.getByTestId('live-status').textContent).toMatch(/Step 6 of 6/);
  });

  it('pauses polling while the tab is hidden and continues when it is visible again', async () => {
    get.mockResolvedValue(job({ state: 'RUNNING', stepIndex: 3 }));
    let hidden = false;
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
    render(<JobView jobId="j1" />);
    await flush(0);
    hidden = true;
    await flush(1500); // poll 2 fires, then it waits for visibility
    const calls = get.mock.calls.length;
    await flush(30000);
    expect(get.mock.calls.length).toBe(calls);
    hidden = false;
    await act(async () => { document.dispatchEvent(new Event('visibilitychange')); await vi.advanceTimersByTimeAsync(0); });
    expect(get.mock.calls.length).toBe(calls + 1);
  });
});
