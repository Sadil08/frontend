import { describe, expect, it } from 'vitest';
import { jobLinkFor } from '../jobLink';

describe('jobLinkFor (H4)', () => {
  it('links MARKING and MARKED papers to their job with a label that fits the state', () => {
    expect(jobLinkFor({ status: 'MARKING', latestJobId: 'j1', latestJobState: 'RUNNING' })).toEqual({ href: '/jobs/j1', label: 'Continue' });
    expect(jobLinkFor({ status: 'MARKING', latestJobId: 'j1', latestJobState: 'AWAITING_REVIEW' })?.label).toBe('Check what we read');
    expect(jobLinkFor({ status: 'MARKED', latestJobId: 'j2', latestJobState: 'DONE' })).toEqual({ href: '/jobs/j2', label: 'See result' });
    expect(jobLinkFor({ status: 'MARKING', latestJobId: 'j3', latestJobState: 'FAILED' })?.label).toBe('See what happened');
  });
  it('has no link without a job, or for papers that are not being marked', () => {
    expect(jobLinkFor({ status: 'MARKED', latestJobId: null, latestJobState: null })).toBeNull();
    expect(jobLinkFor({ status: 'READY', latestJobId: 'j9', latestJobState: 'DONE' })).toBeNull();
    expect(jobLinkFor({ status: 'READING', latestJobId: 'j9', latestJobState: 'RUNNING' })).toBeNull();
  });
});
