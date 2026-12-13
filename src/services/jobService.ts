import apiClient from '@/utils/apiClient';
import { Job, JobResult, JobReview, JobState, ReviewSubmitItem } from '@/types/marking';
import { request } from './apiErrors';

/** States after which polling can stop (AWAITING_REVIEW needs the student, so it also stops). */
const MAX_POLL_FAILURES = 4;
const SETTLED: JobState[] = ['DONE', 'FAILED', 'AWAITING_REVIEW'];

export interface PollOptions {
  intervalMs?: number;
  /** multiply the interval by this after every poll (1 = fixed). Default 1. */
  backoff?: number;
  /** upper bound for the grown interval. Default 10s. */
  maxIntervalMs?: number;
  maxAttempts?: number;
  signal?: AbortSignal;
  onUpdate?: (job: Job) => void;
  /** injectable for tests */
  sleep?: (ms: number) => Promise<void>;
}

/** Resolves once the tab is visible again (immediately when visible or when there is no document). */
function whenVisible(signal?: AbortSignal): Promise<void> {
  if (typeof document === 'undefined' || !document.hidden || signal?.aborted) return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => {
      document.removeEventListener('visibilitychange', onChange);
      signal?.removeEventListener('abort', done);
      resolve();
    };
    const onChange = () => !document.hidden && done();
    document.addEventListener('visibilitychange', onChange);
    signal?.addEventListener('abort', done);
  });
}

export const jobService = {
  get: (id: string) => request<Job>(() => apiClient.get<Job>(`/api/jobs/${id}`)),

  getReview: (id: string) => request<JobReview>(() => apiClient.get(`/api/jobs/${id}/review`)),
  /** 202: the job continues from SCHEME. */
  submitReview: async (id: string, items: ReviewSubmitItem[]): Promise<void> => {
    await request(() => apiClient.put(`/api/jobs/${id}/review`, { items }));
  },
  getResult: (id: string) => request<JobResult>(() => apiClient.get(`/api/jobs/${id}/result`)),

  /** Poll GET /jobs/{id} until it is DONE, FAILED or AWAITING_REVIEW. Rejects on abort or timeout. */
  async poll(id: string, opts: PollOptions = {}): Promise<Job> {
    const { intervalMs = 1500, backoff = 1, maxIntervalMs = 10000, maxAttempts = 200, signal, onUpdate } = opts;
    let wait = intervalMs;
    let failures = 0;
    const sleep = opts.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
    for (let i = 0; i < maxAttempts; i++) {
      if (signal?.aborted) throw new DOMException('Polling cancelled', 'AbortError');
      let job: Job;
      try {
        job = await jobService.get(id);
        failures = 0;
      } catch (e) {
        // a dropped connection must not end the poll: wait and ask again a few times before giving up
        const st = (e as { status?: number })?.status;
        if (++failures > MAX_POLL_FAILURES || (st !== undefined && st < 500 && st !== 429)) throw e;
        await sleep(wait);
        continue;
      }
      onUpdate?.(job);
      if (SETTLED.includes(job.state)) return job;
      await sleep(wait);
      wait = Math.min(maxIntervalMs, Math.round(wait * backoff));
      // pause while the tab is hidden; the next request goes out when the student comes back
      await whenVisible(signal);
    }
    throw new Error('This is taking longer than expected. Please check back in a moment.');
  },
};
