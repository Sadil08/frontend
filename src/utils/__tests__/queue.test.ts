import { describe, expect, it, vi } from 'vitest';
import { createLimiter, withRetry } from '../queue';

describe('createLimiter (M12)', () => {
  it('never runs more than the limit at once and runs everything in order', async () => {
    const run = createLimiter(3);
    let active = 0;
    let peak = 0;
    const started: number[] = [];
    const gates: (() => void)[] = [];
    const jobs = Array.from({ length: 10 }, (_, i) =>
      run(async () => {
        started.push(i);
        active++;
        peak = Math.max(peak, active);
        await new Promise<void>((r) => gates.push(r));
        active--;
        return i;
      })
    );
    await Promise.resolve();
    expect(started).toEqual([0, 1, 2]);
    while (gates.length) {
      gates.shift()!();
      await new Promise((r) => setTimeout(r, 0));
    }
    await vi.waitFor(async () => expect(await Promise.all(jobs)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]));
    expect(peak).toBe(3);
  });
  it('keeps going after a job fails', async () => {
    const run = createLimiter(1);
    const bad = run(async () => {
      throw new Error('boom');
    });
    await expect(bad).rejects.toThrow('boom');
    await expect(run(async () => 'ok')).resolves.toBe('ok');
  });
});

describe('withRetry (429 backoff)', () => {
  it('retries while shouldRetry says so, with the given waits', async () => {
    const waits: number[] = [];
    const fn = vi.fn().mockRejectedValueOnce(new Error('429')).mockRejectedValueOnce(new Error('429')).mockResolvedValue('ok');
    const out = await withRetry(fn, { delaysMs: [10, 20], shouldRetry: () => true, sleep: async (ms) => void waits.push(ms) });
    expect(out).toBe('ok');
    expect(waits).toEqual([10, 20]);
  });
  it('gives up after the last delay and does not retry other errors', async () => {
    const fn = vi.fn().mockRejectedValue(new Error('x'));
    await expect(withRetry(fn, { delaysMs: [1], shouldRetry: () => true, sleep: async () => undefined })).rejects.toThrow('x');
    expect(fn).toHaveBeenCalledTimes(2);
    const other = vi.fn().mockRejectedValue(new Error('y'));
    await expect(withRetry(other, { shouldRetry: () => false, sleep: async () => undefined })).rejects.toThrow('y');
    expect(other).toHaveBeenCalledTimes(1);
  });
  it('stops retrying once aborted', async () => {
    const ac = new AbortController();
    ac.abort();
    const fn = vi.fn().mockRejectedValue(new Error('x'));
    await expect(withRetry(fn, { shouldRetry: () => true, signal: ac.signal, sleep: async () => undefined })).rejects.toThrow('x');
    expect(fn).toHaveBeenCalledTimes(1);
  });
});
