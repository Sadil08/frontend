// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FailedJob } from '../JobViewV2';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), usePathname: () => '/' }));
afterEach(cleanup);

describe('a marking that ended without a result', () => {
  it('promises the credit back only when the fault was ours', () => {
    render(<FailedJob paperId="1" />);
    expect(screen.getByTestId('job-failed').textContent).toContain('Your credit has been returned');
  });

  it('does not promise it when the answers were never confirmed', () => {
    render(<FailedJob paperId="1" errorCode="REVIEW_EXPIRED" />);
    const text = screen.getByTestId('job-failed').textContent ?? '';
    expect(text).toContain('not confirmed in time');
    expect(text).not.toContain('Your credit has been returned');
  });
});
