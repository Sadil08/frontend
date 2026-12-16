/**
 * Typed client for the admin ops API (B-UI-9, product/SPEC.md "Admin ops API"). All routes live under
 * /api/admin/ops/ and answer ADMIN only. Nothing here ever carries answer text, images, file contents,
 * params_json or step output_json: the only personal data is the user id and email.
 *
 * The backend is built on branch feature/admin-ops and not deployed yet; the types below are copied from the
 * contract and scripts/mock-admin-api.mjs serves the same shapes for development and the browser gates.
 */
import apiClient from '@/utils/apiClient';
import { ApiError, NotFoundError, RateLimitedError, SessionExpiredError, ValidationError } from './apiErrors';

/* ---- contract types ------------------------------------------------------------------------------------------ */

export const JOB_STATES = ['QUEUED', 'RUNNING', 'AWAITING_REVIEW', 'DONE', 'FAILED'] as const;
export type JobState = (typeof JOB_STATES)[number];
export const JOB_KINDS = ['PAPER_READ', 'MARKING'] as const;
export type JobKind = (typeof JOB_KINDS)[number];
export type StepStatus = 'DONE' | 'CURRENT' | 'FAILED' | 'PENDING';
export type LedgerKind = 'PAPER' | 'VIDEO' | 'AI';

/** Wrapper used by the two list endpoints. */
export interface OpsPage<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface OpsJobSummary {
  id: string;
  paperId: number;
  userId: number;
  userEmail: string;
  kind: JobKind;
  step: string;
  state: JobState;
  attempts: number;
  createdAt: string;
  updatedAt: string;
  errorCode: string | null;
  /** already sanitised by the server and cut to 200 characters */
  lastError: string | null;
  costMicros: number;
}

export interface OpsJobStep {
  step: string;
  status: StepStatus;
  completedAt: string | null;
}
export interface OpsCreditEvent {
  reason: string;
  delta: number;
  at: string;
}
export interface OpsJobDetail extends OpsJobSummary {
  deferCount: number;
  startedAt: string | null;
  finishedAt: string | null;
  creditHeld: boolean;
  lockedBy: string | null;
  lockedUntil: string | null;
  steps: OpsJobStep[];
  creditEvents: OpsCreditEvent[];
}

export type JobAction = 'RETRY' | 'CANCEL';
export interface JobActionResult {
  jobId: string;
  action: JobAction;
  state: JobState;
  refunded: boolean;
}

export interface KindCounts {
  queued: number;
  running: number;
  awaitingReview: number;
  done: number;
  failed: number;
}
export interface QueueHealth {
  generatedAt: string;
  queueDepth: number;
  active: number;
  oldestDueSeconds: number;
  failedLast1h: number;
  failedLast24h: number;
  finishedLast1h: number;
  finishedLast24h: number;
  failRateLast1h: number;
  failRateLast24h: number;
  byKind: Record<string, KindCounts>;
  aiGuard: { circuitOpen: boolean; circuitOpensInMs: number; consecutiveFailures: number; slotsAvailable: number; slotsTotal: number };
  workersEnabled: boolean;
  thresholds: { alertOldestSeconds: number; alertFailRate: number };
  alerts: { oldestDueTooOld: boolean; failRateTooHigh: boolean; aiCircuitOpen: boolean };
}

export interface CostDay {
  day: string;
  costMicros: number;
  jobs: number;
}
export interface AiCost {
  generatedAt: string;
  perDay: CostDay[];
  perKind: { kind: string; costMicros: number; jobs: number }[];
  topUsers: { userId: number; email: string; costMicros: number; jobs: number }[];
  today: { day: string; costMicros: number; budgetMicros: number; fractionOfBudget: number | null; overBudget: boolean; jobsStarted: number };
  /** What each model cost over the last 30 days. Missing on an older backend. */
  perModel?: { model: string; costMicros: number; calls: number }[];
}

export interface AuditLine {
  id: number;
  adminUserId: number;
  adminEmail: string | null;
  action: string;
  targetType: string;
  targetId: string;
  detail: string | null;
  /** the address the action came from; lines written before this was recorded have none */
  ip?: string | null;
  createdAt: string;
}
export interface AuditQuery {
  action?: string;
  adminId?: number;
  from?: string;
  to?: string;
  page?: number;
  size?: number;
}

export interface LedgerLine {
  id: number;
  userId: number;
  userEmail: string;
  kind: LedgerKind;
  delta: number;
  reason: string;
  refType: string | null;
  refId: number | null;
  jobId: string | null;
  createdAt: string;
}

export type MismatchType = 'NEGATIVE_BALANCE' | 'HOLD_MISSING' | 'FAILED_JOB_NOT_REFUNDED';
export interface Mismatch {
  type: MismatchType | string;
  userId: number;
  userEmail: string;
  kind: LedgerKind | null;
  jobId: string | null;
  ledgerSum: number | null;
  detail: string;
}
export interface Reconciliation {
  generatedAt: string;
  accountsChecked: number;
  jobsChecked: number;
  mismatchCount: number;
  ok: boolean;
  truncated: boolean;
  mismatches: Mismatch[];
  note: string;
}

/* ---- queries ------------------------------------------------------------------------------------------------- */

export interface JobsQuery {
  state?: JobState;
  kind?: JobKind;
  userId?: number;
  /** YYYY-MM-DD */
  from?: string;
  /** YYYY-MM-DD, inclusive */
  to?: string;
  page?: number;
  size?: number;
}
export interface LedgerQuery {
  userId?: number;
  kind?: LedgerKind;
  reason?: string;
  from?: string;
  to?: string;
  page?: number;
  size?: number;
}

const BASE = '/api/admin/ops';
export const MAX_REASON = 200;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Server rules, applied before sending so the UI and the contract agree: page >= 0, size 1..100 (default 20). */
export function clampPaging(page?: number, size?: number): { page: number; size: number } {
  const p = typeof page === 'number' && Number.isFinite(page) ? Math.max(0, Math.floor(page)) : 0;
  const s = typeof size === 'number' && Number.isFinite(size) ? Math.min(100, Math.max(1, Math.floor(size))) : 20;
  return { page: p, size: s };
}

/** Drops empty values and rejects malformed input early (the server answers 400 for it). */
export function buildParams(q: JobsQuery | LedgerQuery | AuditQuery): Record<string, string | number> {
  const out: Record<string, string | number> = {};
  for (const [k, v] of Object.entries(q)) {
    if (k === 'page' || k === 'size') continue;
    if (v === undefined || v === null || v === '') continue;
    if ((k === 'from' || k === 'to') && !DATE.test(String(v))) throw new ValidationError(`${k} must be a date like 2026-12-31`);
    if ((k === 'userId' || k === 'adminId') && !(Number.isInteger(v) && (v as number) > 0)) throw new ValidationError('User id must be a whole number');
    out[k] = typeof v === 'string' ? v.trim() : (v as number);
  }
  const { page, size } = clampPaging(q.page, q.size);
  out.page = page;
  out.size = size;
  return out;
}

/* ---- typed errors -------------------------------------------------------------------------------------------- */

/** 403: signed in but not an ADMIN. */
export class OpsForbiddenError extends ApiError {
  constructor() {
    super('Only administrators can use this page.', 403);
  }
}
/** 409 on retry/cancel: the job is not in a state that allows the action, or the paper already has another active job. */
export class OpsConflictError extends ApiError {
  constructor(readonly action: 'retry' | 'cancel') {
    super(
      action === 'retry'
        ? 'This job cannot be retried now. It is no longer failed, or the paper already has another active job. Refresh to see its current state.'
        : 'This job cannot be cancelled now. It has already finished or failed. Refresh to see its current state.',
      409,
    );
  }
}
/** 400 with the server's own short sentence (for example "Unknown state"). */
export class OpsBadRequestError extends ValidationError {}
/** 5xx, or no answer at all. */
export class OpsUnavailableError extends ApiError {
  constructor(status?: number) {
    super('The admin service is not answering. Try again in a moment.', status);
  }
}

export function mapOpsError(error: unknown, action?: 'retry' | 'cancel'): ApiError {
  if (error instanceof ApiError) return error;
  const res = (error as { response?: { status?: number; data?: { error?: unknown } } })?.response;
  switch (res?.status) {
    case 400:
      return typeof res.data?.error === 'string' && res.data.error.length <= 120 ? new OpsBadRequestError(res.data.error) : new ValidationError();
    case 401:
      return new SessionExpiredError();
    case 403:
      return new OpsForbiddenError();
    case 404:
      return new NotFoundError();
    case 409:
      return new OpsConflictError(action ?? 'retry');
    case 429:
      return new RateLimitedError();
    default:
      return new OpsUnavailableError(res?.status);
  }
}

async function call<T>(fn: () => Promise<{ data: T }>, action?: 'retry' | 'cancel'): Promise<T> {
  try {
    return (await fn()).data;
  } catch (e) {
    throw mapOpsError(e, action);
  }
}

/** The optional reason is trimmed; blank means no body at all. Longer than 200 is refused here, not truncated. */
export function reasonBody(reason?: string): { reason: string } | undefined {
  const r = reason?.trim();
  if (!r) return undefined;
  if (r.length > MAX_REASON) throw new ValidationError(`Reason can be at most ${MAX_REASON} characters`);
  return { reason: r };
}

const quiet = { silent: true } as const;
const enc = encodeURIComponent;

export interface ChatReport {
  id: string;
  userId: number;
  reason: string;
  question: string;
  answer: string;
  createdAt: string;
}

export const adminOpsService = {
  listJobs: (q: JobsQuery = {}) => call(() => apiClient.get<OpsPage<OpsJobSummary>>(`${BASE}/jobs`, { params: buildParams(q), ...quiet })),
  getJob: (id: string) => call(() => apiClient.get<OpsJobDetail>(`${BASE}/jobs/${enc(id)}`, quiet)),
  retryJob: (id: string, reason?: string) => call(() => apiClient.post<JobActionResult>(`${BASE}/jobs/${enc(id)}/retry`, reasonBody(reason), quiet), 'retry'),
  cancelJob: (id: string, reason?: string) => call(() => apiClient.post<JobActionResult>(`${BASE}/jobs/${enc(id)}/cancel`, reasonBody(reason), quiet), 'cancel'),
  queueHealth: () => call(() => apiClient.get<QueueHealth>(`${BASE}/queue-health`, quiet)),
  aiCost: () => call(() => apiClient.get<AiCost>(`${BASE}/ai-cost`, quiet)),
  ledger: (q: LedgerQuery = {}) => call(() => apiClient.get<OpsPage<LedgerLine>>(`${BASE}/credits/ledger`, { params: buildParams(q), ...quiet })),
  /** Every line the filters match (up to 10,000), as the server's CSV text. Each export is logged by the server. */
  ledgerCsv: (q: LedgerQuery = {}) => {
    const { page: _p, size: _s, ...filters } = buildParams(q);
    return call(() => apiClient.get<string>(`${BASE}/credits/ledger.csv`, { params: filters, responseType: 'text', ...quiet }));
  },
  auditLog: (q: AuditQuery = {}) => call(() => apiClient.get<OpsPage<AuditLine>>(`${BASE}/audit-log`, { params: buildParams(q), ...quiet })),
  chatReports: (page = 0, size = 20) => call(() => apiClient.get<OpsPage<ChatReport>>(`${BASE}/chat-reports`, { params: { page, size }, ...quiet })),
  reconciliation: (userId?: number) => call(() => apiClient.get<Reconciliation>(`${BASE}/credits/reconciliation`, { params: userId ? { userId } : undefined, ...quiet })),
};
