/** Run async jobs with at most `limit` in flight; the rest wait in order. */
export function createLimiter(limit: number) {
  let active = 0;
  const waiting: (() => void)[] = [];
  const next = () => {
    if (active >= limit) return;
    const go = waiting.shift();
    if (go) {
      active++;
      go();
    }
  };
  return function run<T>(job: () => Promise<T>): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      waiting.push(() => {
        job().then(resolve, reject).finally(() => {
          active--;
          next();
        });
      });
      next();
    });
  };
}

export interface RetryOptions {
  /** waits between attempts; its length is the number of retries */
  delaysMs?: number[];
  shouldRetry: (e: unknown) => boolean;
  sleep?: (ms: number) => Promise<void>;
  signal?: AbortSignal;
}

/** Call `fn`, retrying with the given waits while `shouldRetry(error)` says so. */
export async function withRetry<T>(fn: () => Promise<T>, o: RetryOptions): Promise<T> {
  const delays = o.delaysMs ?? [1500, 3000, 6000];
  const sleep = o.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  for (let i = 0; ; i++) {
    try {
      return await fn();
    } catch (e) {
      if (i >= delays.length || !o.shouldRetry(e) || o.signal?.aborted) throw e;
      await sleep(delays[i]);
    }
  }
}
