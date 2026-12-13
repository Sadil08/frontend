import { describe, expect, it } from 'vitest';
import { BUDGET_VIEW, budgetState, checkDateRange, chartScale, costChartSummary, csvCell, deriveAlerts, deriveSignals, formatDateTime, formatDelta, formatDuration, formatMicros, formatPercent, jobActions, jobStatus, kindShares, parseUserId, signalWord, stepStatus, toCsv } from '../format';
import { calmCost, calmQueue } from './fixtures';
import { JOB_STATES } from '@/services/adminOpsService';
import { isV2AdminRoute } from '../routes';

describe('money and numbers', () => {
  it('formats millionths of a dollar and never shows a real cost as $0.00', () => {
    expect(formatMicros(152000)).toBe('$0.15');
    expect(formatMicros(2_500_000)).toBe('$2.50');
    expect(formatMicros(0)).toBe('$0.00');
    expect(formatMicros(400)).toBe('$0.0004');
    expect(formatMicros(null)).toBe('–');
  });
  it('percent and signed deltas use real characters, not colour', () => {
    expect(formatPercent(0.125)).toBe('13%');
    expect(formatPercent(0.05)).toBe('5%');
    expect(formatPercent(0.022)).toBe('2.2%');
    expect(formatPercent(null)).toBe('–');
    expect(formatDelta(3)).toBe('+3');
    expect(formatDelta(-2)).toBe('−2');
    expect(formatDelta(0)).toBe('0');
  });
});

describe('time', () => {
  it('formats zoneless server times from the text, so the time zone of the browser never shifts them', () => {
    expect(formatDateTime('2026-12-13T10:01:02')).toBe('13 Dec 2026, 10:01');
    expect(formatDateTime(null)).toBe('–');
    expect(formatDateTime('garbage')).toBe('garbage');
  });
  it('formats durations in the largest sensible unit', () => {
    expect(formatDuration(41.5)).toBe('42 s');
    expect(formatDuration(300)).toBe('5 min');
    expect(formatDuration(3900)).toBe('1 h 5 min');
    expect(formatDuration(90000)).toBe('1 d 1 h');
    expect(formatDuration(-1)).toBe('–');
  });
});

describe('job status mapping: word + shape for every state', () => {
  it('gives each state a label and an icon', () => {
    for (const s of JOB_STATES) {
      const v = jobStatus(s);
      expect(v.label.length).toBeGreaterThan(2);
      expect(v.icon).toBeTruthy();
    }
    expect(jobStatus('FAILED').label).toBe('Failed');
    expect(jobStatus('FAILED').tone).toBe('pen');
    expect(jobStatus('FAILED', 'CANCELLED').label).toBe('Cancelled');
    expect(jobStatus('AWAITING_REVIEW').label).toBe('Waiting for review');
    expect(new Set(JOB_STATES.map((s) => jobStatus(s).label)).size).toBe(JOB_STATES.length);
  });
  it('step statuses are distinct words', () => {
    expect(new Set((['DONE', 'CURRENT', 'FAILED', 'PENDING'] as const).map((s) => stepStatus(s).label)).size).toBe(4);
  });
  it('retry is for failed jobs, cancel for jobs that can still stop (the server rules)', () => {
    expect(jobActions({ state: 'FAILED' })).toEqual({ retry: true, cancel: false });
    expect(jobActions({ state: 'QUEUED' })).toEqual({ retry: false, cancel: true });
    expect(jobActions({ state: 'RUNNING' })).toEqual({ retry: false, cancel: true });
    expect(jobActions({ state: 'AWAITING_REVIEW' })).toEqual({ retry: false, cancel: true });
    expect(jobActions({ state: 'DONE' })).toEqual({ retry: false, cancel: false });
  });
});

describe('queue health signals and alerts', () => {
  it('is all OK and has no alerts for the contract example', () => {
    expect(deriveSignals(calmQueue).every((s) => s.level === 'ok')).toBe(true);
    expect(deriveAlerts(calmQueue, calmCost)).toEqual([]);
  });
  it('turns each server alert flag into a worded signal and an alert message', () => {
    const q = { ...calmQueue, oldestDueSeconds: 700, failRateLast1h: 0.5, alerts: { oldestDueTooOld: true, failRateTooHigh: true, aiCircuitOpen: true }, aiGuard: { ...calmQueue.aiGuard, circuitOpen: true, circuitOpensInMs: 30000 }, workersEnabled: false };
    const signals = deriveSignals(q);
    expect(signals.map((s) => signalWord(s))).toEqual(['Slow', 'High', 'Open', 'Off']);
    expect(signals.map((s) => s.level)).toEqual(['warn', 'bad', 'bad', 'warn']);
    expect(deriveAlerts(q, calmCost).map((a) => a.key)).toEqual(['slow', 'fail', 'ai', 'workers']);
  });
  it('says "nothing waiting" rather than a stale age when the queue is empty', () => {
    expect(deriveSignals({ ...calmQueue, queueDepth: 0 })[0].value).toBe('Nothing waiting');
    expect(deriveSignals({ ...calmQueue, finishedLast1h: 0, failRateLast1h: 0 })[1].value).toBe('No jobs finished');
  });
  it('splits a kind into shares that add up to 100 and tolerates zero jobs', () => {
    const sh = kindShares(calmQueue.byKind.MARKING);
    expect(Math.round(sh.reduce((a, s) => a + s.pct, 0))).toBe(100);
    expect(kindShares({ queued: 0, running: 0, awaitingReview: 0, done: 0, failed: 0 }).every((s) => s.pct === 0)).toBe(true);
  });
});

describe('AI cost and budget', () => {
  it('maps the budget to a word with a shape', () => {
    expect(budgetState(calmCost.today)).toBe('ok');
    expect(budgetState({ ...calmCost.today, fractionOfBudget: 0.85 })).toBe('near');
    expect(budgetState({ ...calmCost.today, fractionOfBudget: 1.2, overBudget: true })).toBe('over');
    expect(budgetState({ ...calmCost.today, budgetMicros: 0, fractionOfBudget: null })).toBe('none');
    for (const v of Object.values(BUDGET_VIEW)) {
      expect(v.word).toBeTruthy();
      expect(v.icon).toBeTruthy();
    }
    expect(new Set(Object.values(BUDGET_VIEW).map((v) => v.word)).size).toBe(4);
  });
  it('raises an alert when near or over budget', () => {
    const over = { ...calmCost, today: { ...calmCost.today, costMicros: 24_000_000, fractionOfBudget: 1.2, overBudget: true } };
    expect(deriveAlerts(undefined, over)[0]).toMatchObject({ key: 'budget', level: 'bad' });
    const near = { ...calmCost, today: { ...calmCost.today, fractionOfBudget: 0.9 } };
    expect(deriveAlerts(undefined, near)[0]).toMatchObject({ key: 'budget', level: 'warn' });
  });
  it('scales bars so the budget line and the tallest bar share one axis', () => {
    const s = chartScale(calmCost.perDay, calmCost.today.budgetMicros);
    expect(s.heights).toHaveLength(30);
    expect(s.budgetPct).toBeGreaterThan(s.heights[29]);
    expect(Math.max(...s.heights)).toBeLessThanOrEqual(100);
    expect(chartScale([{ day: 'x', costMicros: 0, jobs: 0 }], 0)).toEqual({ heights: [0], budgetPct: null, maxMicros: 0 });
  });
  it('writes a text alternative for the chart', () => {
    const t = costChartSummary(calmCost);
    expect(t).toContain('last 30 days');
    expect(t).toContain('$2.50');
    expect(t).toContain('0 days over');
  });
});

describe('CSV export', () => {
  it('quotes and escapes', () => {
    expect(csvCell('a,b')).toBe('"a,b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell(null)).toBe('');
    expect(csvCell(-1)).toBe('-1');
  });
  it('defuses spreadsheet formulas in text', () => {
    expect(csvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`);
    expect(csvCell('+1')).toBe("'+1");
    expect(csvCell('@SUM(A1)')).toBe("'@SUM(A1)");
  });
  it('builds rows with CRLF', () => {
    expect(toCsv(['a', 'b'], [[1, 'x']])).toBe('a,b\r\n1,x\r\n');
  });
});

describe('filter input checks', () => {
  it('parses a user id', () => {
    expect(parseUserId('')).toEqual({});
    expect(parseUserId(' 42 ')).toEqual({ value: 42 });
    expect(parseUserId('4x').error).toBeTruthy();
    expect(parseUserId('0').error).toBeTruthy();
    expect(parseUserId('-3').error).toBeTruthy();
  });
  it('checks the date range', () => {
    expect(checkDateRange('2026-12-02', '2026-12-01')).toBeTruthy();
    expect(checkDateRange('2026-12-01', '2026-12-01')).toBeUndefined();
    expect(checkDateRange('', '2026-12-01')).toBeUndefined();
  });
});

describe('v2 admin routes', () => {
  it('knows which admin pages have a v2 screen', () => {
    for (const p of ['/admin', '/admin/', '/admin/jobs', '/admin/credits', '/admin/users', '/admin/schools', '/admin/feedback']) expect(isV2AdminRoute(p)).toBe(true);
    for (const p of ['/admin/users/5', '/admin/papers', '/admin/bundles', '/', null]) expect(isV2AdminRoute(p)).toBe(false);
  });
});
