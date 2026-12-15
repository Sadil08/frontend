// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/services/reportService', () => ({ reportService: { forPaper: vi.fn(), topics: vi.fn() } }));

import { reportService } from '@/services/reportService';
import TopicsOverview from '../TopicsOverview';

const topics = vi.mocked(reportService.topics);

beforeEach(() => {
  topics.mockReset();
});
afterEach(cleanup);

describe('topics across all papers', () => {
  it('lists the weakest first with marks and paper counts', async () => {
    topics.mockResolvedValue([
      { topic: 'Calculus', awarded: 1, available: 2, percent: 50, papers: 1 },
      { topic: 'Algebra', awarded: 5, available: 8, percent: 63, papers: 2 },
    ]);
    render(<TopicsOverview />);
    const list = await screen.findByRole('list', { name: 'Marks by topic across papers' });
    expect(list.textContent).toMatch(/Calculus.*1 \/ 2 \(50%\).*in 1 paper.*Algebra.*5 \/ 8 \(63%\).*in 2 papers/);
    expect(screen.getByRole('meter', { name: 'Calculus marks' }).getAttribute('aria-valuenow')).toBe('50');
  });

  it('shows nothing until there is a marked paper, or if it cannot load', async () => {
    topics.mockResolvedValue([]);
    const a = render(<TopicsOverview />);
    await waitFor(() => expect(topics).toHaveBeenCalledTimes(1));
    expect(a.container.textContent).toBe('');
    cleanup();
    topics.mockRejectedValue(new Error('gone'));
    const b = render(<TopicsOverview />);
    await waitFor(() => expect(topics).toHaveBeenCalledTimes(2));
    expect(b.container.textContent).toBe('');
  });
});
