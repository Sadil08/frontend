import apiClient from '@/utils/apiClient';
import { Job, JobState } from '@/types/marking';
import { request } from './apiErrors';

/** States after which polling can stop (AWAITING_REVIEW needs the student, so it also stops). */
const SETTLED: JobState[] = ['DONE', 'FAILED', 'AWAITING_REVIEW'];

export interface PollOptions {
  intervalMs?: number;
  maxAttempts?: number;
  signal?: AbortSignal;
  onUpdate?: (job: Job) => void;
  /** injectable for tests */
  sleep?: (ms: number) => Promise<void>;
}

export const jobService = {
  get: (id: string) => request<Job>(() => apiClient.get<Job>(`/api/jobs/${id}`)),

  /** Poll GET /jobs/{id} until it is DONE, FAILED or AWAITING_REVIEW. Rejects on abort or timeout. */
  async poll(id: string, opts: PollOptions = {}): Promise<Job> {
    const { intervalMs = 1500, maxAttempts = 200, signal, onUpdate } = opts;
    const sleep = opts.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
    for (let i = 0; i < maxAttempts; i++) {
      if (signal?.aborted) throw new DOMException('Polling cancelled', 'AbortError');
      const job = await jobService.get(id);
      onUpdate?.(job);
      if (SETTLED.includes(job.state)) return job;
      await sleep(intervalMs);
    }
    throw new Error('This is taking longer than expected. Please check back in a moment.');
  },
};
