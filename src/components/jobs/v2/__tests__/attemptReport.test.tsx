// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/services/reportService', () => ({ reportService: { forPaper: vi.fn(), topics: vi.fn() } }));

import { reportService, type AttemptReport as Report } from '@/services/reportService';
import AttemptReport from '../AttemptReport';

const forPaper = vi.mocked(reportService.forPaper);
const attempt = (n: number, awarded: number, percent: number) => ({ n, paperId: n, jobId: `j${n}`, createdAt: '2026-12-15T10:00:00', awarded, available: 6, percent });
const TWO: Report = {
  paperName: 'Paper 1',
  attempts: [attempt(1, 3, 50), attempt(2, 4, 67)],
  questions: [
    { label: '1', max: 4, marks: [1, 3], trend: 'UP' },
    { label: '2', max: 2, marks: [2, 1], trend: 'DOWN' },
  ],
  topics: [
    { topic: 'Calculus', awarded: 1, available: 2, percent: 50, previousPercent: 100, trend: 'DOWN' },
    { topic: 'Algebra', awarded: 3, available: 4, percent: 75, previousPercent: 25, trend: 'UP' },
  ],
  weakest: ['Calculus', 'Algebra'],
  summary: '',
};
const ONE: Report = {
  ...TWO,
  attempts: [attempt(1, 3, 50)],
  questions: [{ label: '1', max: 4, marks: [3], trend: 'NEW' }],
  topics: [{ topic: 'Algebra', awarded: 3, available: 4, percent: 75, previousPercent: null, trend: 'NEW' }],
  weakest: ['Algebra'],
};

beforeEach(() => {
  forPaper.mockReset();
});
afterEach(cleanup);

describe('the report after marking', () => {
  it('with two attempts shows each attempt, topic trends in words, and each question side by side', async () => {
    forPaper.mockResolvedValue(TWO);
    render(<AttemptReport paperId={7} />);
    expect(await screen.findByText('How you are improving')).toBeTruthy();
    expect(screen.getByRole('list', { name: 'Your attempts' }).textContent).toMatch(/Attempt 1.*3 \/ 6.*Attempt 2.*4 \/ 6/);
    expect(screen.getByText(/Work on these first/).textContent).toContain('Calculus, Algebra');
    const topics = within(screen.getByRole('list', { name: 'Marks by topic' }));
    expect(topics.getByText('Lower than last time')).toBeTruthy();
    expect(topics.getByText('Better than last time')).toBeTruthy();
    expect(topics.getByText('Last time 100%')).toBeTruthy();
    const table = screen.getByRole('table');
    expect(within(table).getAllByRole('row')).toHaveLength(3);
    expect(within(table).getByText('3 / 4')).toBeTruthy();
    // trend is never colour alone: every chip has a word and an icon
    const chips = document.querySelectorAll('[data-trend]');
    expect(chips.length).toBeGreaterThan(0);
    for (const w of chips) expect(w.closest('span.inline-flex')?.querySelector('svg')).not.toBeNull();
  });

  it('with one attempt shows the topics without any comparison', async () => {
    forPaper.mockResolvedValue(ONE);
    render(<AttemptReport paperId={7} />);
    expect(await screen.findByText('Your topics')).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.queryByText('First time')).toBeNull();
    expect(screen.getByRole('meter', { name: 'Algebra marks' }).getAttribute('aria-valuenow')).toBe('75');
  });

  it('says so when nothing is weak', async () => {
    forPaper.mockResolvedValue({ ...ONE, weakest: [] });
    render(<AttemptReport paperId={7} />);
    expect(await screen.findByText(/No weak topics/)).toBeTruthy();
  });

  it('shows nothing at all when the report cannot load', async () => {
    forPaper.mockRejectedValue(new Error('gone'));
    const r = render(<AttemptReport paperId={8} />);
    await waitFor(() => expect(forPaper).toHaveBeenCalledTimes(1));
    expect(r.container.textContent).toBe('');
  });
});
