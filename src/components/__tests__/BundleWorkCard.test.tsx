// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BundleWorkCard } from '../BundleWorkCard';
import type { BundleWorkPaper } from '@/services/bundleWorkService';

const base: BundleWorkPaper = { paperId: 5, name: 'Paper 32', totalMarks: 50, attemptsUsed: 0, maxAttempts: 2, current: null, marked: [] };
afterEach(cleanup);

describe('BundleWorkCard', () => {
  it('starts a fresh paper and shows the attempts left', () => {
    const onStart = vi.fn();
    render(<BundleWorkCard paper={base} busy={false} onStart={onStart} />);
    expect(screen.getByText('2/2 attempts left')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Start/ }));
    expect(onStart).toHaveBeenCalled();
  });

  it('continues an open copy, even with no attempts left', () => {
    render(<BundleWorkCard paper={{ ...base, attemptsUsed: 2, current: { myPaperId: 9, status: 'READY', latestJobId: null } }} busy={false} onStart={() => undefined} />);
    expect((screen.getByRole('button', { name: /Continue/ }) as HTMLButtonElement).disabled).toBe(false);
  });

  it('after the last marked attempt it shows the result and no way to start again', () => {
    render(<BundleWorkCard paper={{ ...base, attemptsUsed: 2, current: { myPaperId: 9, status: 'MARKED', latestJobId: 'job-1' }, marked: [{ myPaperId: 9, jobId: 'job-1', awarded: 10, available: 12 }] }} busy={false} onStart={() => undefined} />);
    expect((screen.getByRole('button', { name: /No attempts left/ }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByRole('link', { name: /Attempt 1: 10\/12/ }).getAttribute('href')).toBe('/jobs/job-1');
  });

  it('offers another try while an attempt is left', () => {
    render(<BundleWorkCard paper={{ ...base, attemptsUsed: 1, current: { myPaperId: 9, status: 'MARKED', latestJobId: 'job-1' }, marked: [{ myPaperId: 9, jobId: 'job-1', awarded: 10, available: 12 }] }} busy={false} onStart={() => undefined} />);
    expect(screen.getByRole('button', { name: /Try again/ })).toBeTruthy();
  });
});
