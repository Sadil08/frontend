import type { AiCost, LedgerLine, OpsJobDetail, OpsJobSummary, OpsPage, QueueHealth, Reconciliation } from '@/services/adminOpsService';

/** Contract examples from product/SPEC.md "Admin ops API", typed so a change in the types breaks the fixtures. */
export const failedJob: OpsJobSummary = {
  id: '6f1c0000-aaaa-bbbb-cccc-000000000001',
  paperId: 42,
  userId: 7,
  userEmail: 'kid@school.test',
  kind: 'MARKING',
  step: 'MARK',
  state: 'FAILED',
  attempts: 2,
  createdAt: '2026-12-13T10:01:02',
  updatedAt: '2026-12-13T10:04:40',
  errorCode: 'FAILED',
  lastError: 'Model returned invalid JSON',
  costMicros: 152000,
};
export const reviewJob: OpsJobSummary = { ...failedJob, id: '7a2d0000-aaaa-bbbb-cccc-000000000002', step: 'REVIEW', state: 'AWAITING_REVIEW', attempts: 0, errorCode: null, lastError: null, costMicros: 40000 };
export const jobsPage: OpsPage<OpsJobSummary> = { content: [failedJob, reviewJob], page: 0, size: 20, totalElements: 2, totalPages: 1 };

export const failedDetail: OpsJobDetail = {
  ...failedJob,
  deferCount: 0,
  startedAt: '2026-12-13T10:01:10',
  finishedAt: '2026-12-13T10:04:40',
  creditHeld: true,
  lockedBy: null,
  lockedUntil: null,
  steps: [
    { step: 'READ_ANSWERS', status: 'DONE', completedAt: '2026-12-13T10:01:30' },
    { step: 'MARK', status: 'FAILED', completedAt: null },
  ],
  creditEvents: [{ reason: 'MARK_HOLD', delta: -1, at: '2026-12-13T10:01:02' }],
};
export const reviewDetail: OpsJobDetail = { ...failedDetail, ...reviewJob, startedAt: '2026-12-13T10:01:10', finishedAt: null, creditHeld: true, steps: [{ step: 'REVIEW', status: 'CURRENT', completedAt: null }], creditEvents: [] };

export const calmQueue: QueueHealth = {
  generatedAt: '2026-12-13T12:00:00',
  queueDepth: 3,
  active: 2,
  oldestDueSeconds: 41.5,
  failedLast1h: 1,
  failedLast24h: 4,
  finishedLast1h: 20,
  finishedLast24h: 180,
  failRateLast1h: 0.05,
  failRateLast24h: 0.022,
  byKind: {
    PAPER_READ: { queued: 1, running: 0, awaitingReview: 0, done: 90, failed: 2 },
    MARKING: { queued: 2, running: 2, awaitingReview: 5, done: 80, failed: 2 },
  },
  aiGuard: { circuitOpen: false, circuitOpensInMs: 0, consecutiveFailures: 0, slotsAvailable: 8, slotsTotal: 8 },
  workersEnabled: true,
  thresholds: { alertOldestSeconds: 300, alertFailRate: 0.25 },
  alerts: { oldestDueTooOld: false, failRateTooHigh: false, aiCircuitOpen: false },
};

const days = Array.from({ length: 30 }, (_, i) => ({ day: `2026-11-${String(14 + i).padStart(2, '0')}`, costMicros: 0, jobs: 0 }));
export const calmCost: AiCost = {
  generatedAt: '2026-12-13T12:00:00',
  perDay: days.map((d, i) => (i === 29 ? { day: '2026-12-13', costMicros: 2_500_000, jobs: 41 } : d)),
  perKind: [
    { kind: 'MARKING', costMicros: 3_400_000, jobs: 120 },
    { kind: 'PAPER_READ', costMicros: 410_000, jobs: 300 },
  ],
  topUsers: [{ userId: 7, email: 'kid@school.test', costMicros: 900_000, jobs: 14 }],
  today: { day: '2026-12-13', costMicros: 2_500_000, budgetMicros: 20_000_000, fractionOfBudget: 0.125, overBudget: false, jobsStarted: 41 },
};

export const ledgerLine: LedgerLine = { id: 311, userId: 7, userEmail: 'kid@school.test', kind: 'PAPER', delta: -1, reason: 'MARK_HOLD', refType: 'JOB', refId: null, jobId: failedJob.id, createdAt: '2026-12-13T10:01:02' };

export const badRecon: Reconciliation = {
  generatedAt: '2026-12-13T12:00:00',
  accountsChecked: 530,
  jobsChecked: 410,
  mismatchCount: 1,
  ok: false,
  truncated: false,
  mismatches: [{ type: 'NEGATIVE_BALANCE', userId: 9, userEmail: 'x@y.test', kind: 'PAPER', jobId: null, ledgerSum: -4, detail: 'Ledger sum is below zero' }],
  note: 'Balances are derived from the ledger (sum of deltas), not stored; findings are ledger inconsistencies.',
};
