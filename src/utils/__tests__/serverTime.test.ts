import { describe, expect, it } from 'vitest';
import { serverDate, serverMs } from '../serverTime';
import { isSlow } from '@/components/v2/flow/ProgressV2';

describe('serverTime', () => {
  it('reads a time without a zone as UTC, whatever zone the browser is in', () => {
    expect(serverMs('2026-12-23T02:46:43.241416')).toBe(Date.UTC(2026, 11, 23, 2, 46, 43, 241));
  });
  it('leaves a time that has a zone, and a plain date, alone', () => {
    expect(serverMs('2026-12-23T02:46:43Z')).toBe(Date.UTC(2026, 11, 23, 2, 46, 43));
    expect(serverMs('2026-12-23T08:16:43+05:30')).toBe(Date.UTC(2026, 11, 23, 2, 46, 43));
    expect(serverDate('2026-12-30').getTime()).toBe(Date.UTC(2026, 11, 30));
  });
  it('a job changed ten seconds ago is not slow, a zone-less UTC time included', () => {
    const now = Date.UTC(2026, 11, 23, 2, 50, 0);
    expect(isSlow({ state: 'RUNNING', updatedAt: '2026-12-23T02:49:50.000000' }, now)).toBe(false);
    expect(isSlow({ state: 'RUNNING', updatedAt: '2026-12-23T02:40:00.000000' }, now)).toBe(true);
  });
});
