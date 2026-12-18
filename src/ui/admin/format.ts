/**
 * Pure helpers for the admin screens: money, time, status mapping, alert derivation, CSV. No React, no DOM, so they are
 * unit tested directly. Status is always word + shape (icon) + tone; the tone is never the only carrier.
 */
import type { AiCost, CostDay, JobState, OpsJobSummary, QueueHealth, StepStatus } from '@/services/adminOpsService';
import type { ChipTone } from '@/ui/v2/Chip';
import type { IconName } from '@/ui/v2/icons';

/* ---- money --------------------------------------------------------------------------------------------------- */

/** costMicros is millionths of a dollar. Sub-cent amounts keep four decimals so a cheap job never shows as $0.00. */
export function formatMicros(micros: number | null | undefined): string {
  if (micros === null || micros === undefined || !Number.isFinite(micros)) return '–';
  const usd = micros / 1_000_000;
  if (usd === 0) return '$0.00';
  const abs = Math.abs(usd);
  const digits = abs < 0.01 ? 4 : 2;
  const s = abs.toFixed(digits);
  return `${usd < 0 ? '−' : ''}$${s}`;
}

export function formatPercent(fraction: number | null | undefined): string {
  if (fraction === null || fraction === undefined || !Number.isFinite(fraction)) return '–';
  const p = fraction * 100;
  return `${Math.abs(p) >= 10 || Number.isInteger(p) ? Math.round(p) : p.toFixed(1)}%`;
}

/** +3 / −2 / 0 with a real sign character so the direction never depends on colour. */
export function formatDelta(n: number): string {
  if (n > 0) return `+${n}`;
  if (n < 0) return `−${Math.abs(n)}`;
  return '0';
}

/* ---- time ---------------------------------------------------------------------------------------------------- */

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Server times are ISO local date-times without a zone, so they are formatted from the text, never through Date. */
export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '–';
  const m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/.exec(iso);
  if (!m) return iso;
  return `${Number(m[3])} ${MONTHS[Number(m[2]) - 1] ?? m[2]} ${m[1]}, ${m[4]}:${m[5]}`;
}
export function formatDay(day: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  return m ? `${Number(m[3])} ${MONTHS[Number(m[2]) - 1] ?? m[2]}` : day;
}

export function formatDuration(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds) || seconds < 0) return '–';
  const s = Math.round(seconds);
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return m % 60 ? `${h} h ${m % 60} min` : `${h} h`;
  const d = Math.floor(h / 24);
  return h % 24 ? `${d} d ${h % 24} h` : `${d} d`;
}

/* ---- job status ---------------------------------------------------------------------------------------------- */

export interface StatusView {
  label: string;
  tone: ChipTone;
  icon: IconName;
}

export function jobStatus(state: JobState, errorCode?: string | null): StatusView {
  switch (state) {
    case 'QUEUED':
      return { label: 'Queued', tone: 'neutral', icon: 'queue' };
    case 'RUNNING':
      return { label: 'Running', tone: 'accent', icon: 'settings' };
    case 'AWAITING_REVIEW':
      return { label: 'Waiting for review', tone: 'review', icon: 'wave' };
    case 'DONE':
      return { label: 'Done', tone: 'positive', icon: 'tick' };
    case 'FAILED':
      return errorCode === 'CANCELLED' ? { label: 'Cancelled', tone: 'neutral', icon: 'close' } : { label: 'Failed', tone: 'pen', icon: 'cross' };
    default:
      return { label: String(state), tone: 'neutral', icon: 'info' };
  }
}

export function stepStatus(status: StepStatus): StatusView {
  switch (status) {
    case 'DONE':
      return { label: 'Done', tone: 'positive', icon: 'tick' };
    case 'CURRENT':
      return { label: 'Current', tone: 'accent', icon: 'settings' };
    case 'FAILED':
      return { label: 'Stopped here', tone: 'pen', icon: 'cross' };
    default:
      return { label: 'Not started', tone: 'neutral', icon: 'queue' };
  }
}

/** Retry only makes sense for a failed job; cancel for one that can still be stopped. Mirrors the server rules. */
export function jobActions(job: Pick<OpsJobSummary, 'state'>): { retry: boolean; cancel: boolean } {
  return { retry: job.state === 'FAILED', cancel: job.state === 'QUEUED' || job.state === 'RUNNING' || job.state === 'AWAITING_REVIEW' };
}

const KIND_LABEL: Record<string, string> = { PAPER_READ: 'Reading a paper', MARKING: 'Marking' };
export const kindLabel = (k: string): string => KIND_LABEL[k] ?? humanise(k);

export function humanise(code: string): string {
  const t = code.toLowerCase().replace(/_/g, ' ');
  return t.charAt(0).toUpperCase() + t.slice(1);
}

const STEP_LABEL: Record<string, string> = { READ_ANSWERS: 'Read answers', REVIEW: 'Review', SCHEME: 'Scheme', MARK: 'Mark' };
export const stepLabel = (s: string): string => STEP_LABEL[s] ?? humanise(s);

/* ---- queue health and budget --------------------------------------------------------------------------------- */

export type Level = 'ok' | 'warn' | 'bad';
export interface Signal {
  key: string;
  label: string;
  value: string;
  detail?: string;
  level: Level;
}

const LEVEL_VIEW: Record<Level, { word: string; tone: ChipTone; icon: IconName }> = {
  ok: { word: 'OK', tone: 'positive', icon: 'tick' },
  warn: { word: 'Slow', tone: 'caution', icon: 'alert' },
  bad: { word: 'Problem', tone: 'pen', icon: 'cross' },
};
export const levelView = (l: Level) => LEVEL_VIEW[l];

/** Word for a signal: the level default, overridden where a specific word reads better. */
export function signalWord(s: Signal): string {
  if (s.key === 'fail-rate' && s.level !== 'ok') return 'High';
  if (s.key === 'ai-circuit' && s.level !== 'ok') return 'Open';
  if (s.key === 'workers' && s.level !== 'ok') return 'Off';
  if (s.key === 'oldest' && s.level !== 'ok') return 'Slow';
  return LEVEL_VIEW[s.level].word;
}

export function deriveSignals(q: QueueHealth): Signal[] {
  return [
    {
      key: 'oldest',
      label: 'Oldest waiting job',
      value: q.queueDepth === 0 ? 'Nothing waiting' : formatDuration(q.oldestDueSeconds),
      detail: `Alert after ${formatDuration(q.thresholds.alertOldestSeconds)}`,
      level: q.alerts.oldestDueTooOld ? 'warn' : 'ok',
    },
    {
      key: 'fail-rate',
      label: 'Failure rate, last hour',
      value: q.finishedLast1h === 0 ? 'No jobs finished' : formatPercent(q.failRateLast1h),
      detail: `${q.failedLast1h} of ${q.finishedLast1h} finished. Alert above ${formatPercent(q.thresholds.alertFailRate)}`,
      level: q.alerts.failRateTooHigh ? 'bad' : 'ok',
    },
    {
      key: 'ai-circuit',
      label: 'AI service',
      value: q.aiGuard.circuitOpen ? `Paused, retry in ${formatDuration(q.aiGuard.circuitOpensInMs / 1000)}` : `${q.aiGuard.slotsAvailable} of ${q.aiGuard.slotsTotal} slots free`,
      detail: q.aiGuard.consecutiveFailures ? `${q.aiGuard.consecutiveFailures} failures in a row (this server only)` : 'This server only, not the whole cluster',
      level: q.alerts.aiCircuitOpen ? 'bad' : 'ok',
    },
    {
      key: 'workers',
      label: 'Workers',
      value: q.workersEnabled ? 'Running' : 'Switched off',
      detail: `${q.active} active job${q.active === 1 ? '' : 's'}`,
      level: q.workersEnabled ? 'ok' : 'warn',
    },
  ];
}

export interface AlertMessage {
  key: string;
  level: Exclude<Level, 'ok'>;
  title: string;
  body: string;
}

/** What the strip at the top of the dashboard says. Empty means all clear. */
export function deriveAlerts(q: QueueHealth | undefined, cost: AiCost | undefined): AlertMessage[] {
  const out: AlertMessage[] = [];
  if (q) {
    if (q.alerts.oldestDueTooOld) out.push({ key: 'slow', level: 'warn', title: 'Queue is slow', body: `The oldest waiting job has been waiting ${formatDuration(q.oldestDueSeconds)}. The alert threshold is ${formatDuration(q.thresholds.alertOldestSeconds)}.` });
    if (q.alerts.failRateTooHigh) out.push({ key: 'fail', level: 'bad', title: 'Many jobs are failing', body: `${formatPercent(q.failRateLast1h)} of jobs finished in the last hour failed (${q.failedLast1h} of ${q.finishedLast1h}).` });
    if (q.alerts.aiCircuitOpen) out.push({ key: 'ai', level: 'bad', title: 'AI service paused', body: 'This server stopped calling the AI service after repeated failures. It tries again on its own.' });
    if (!q.workersEnabled) out.push({ key: 'workers', level: 'warn', title: 'Workers are switched off', body: 'Queued jobs will not run until workers are enabled.' });
  }
  if (cost) {
    const b = budgetState(cost.today);
    if (b === 'over') out.push({ key: 'budget', level: 'bad', title: 'Over the daily AI budget', body: `Spent ${formatMicros(cost.today.costMicros)} of ${formatMicros(cost.today.budgetMicros)} today.` });
    else if (b === 'near') out.push({ key: 'budget', level: 'warn', title: 'Close to the daily AI budget', body: `Spent ${formatMicros(cost.today.costMicros)} of ${formatMicros(cost.today.budgetMicros)} today (${formatPercent(cost.today.fractionOfBudget)}).` });
  }
  return out;
}

export type BudgetState = 'none' | 'ok' | 'near' | 'over';
export const NEAR_BUDGET = 0.8;
export function budgetState(today: AiCost['today']): BudgetState {
  if (!today.budgetMicros || today.fractionOfBudget === null) return 'none';
  if (today.overBudget || today.fractionOfBudget > 1) return 'over';
  return today.fractionOfBudget >= NEAR_BUDGET ? 'near' : 'ok';
}
export const BUDGET_VIEW: Record<BudgetState, { word: string; tone: ChipTone; icon: IconName }> = {
  none: { word: 'No budget set', tone: 'neutral', icon: 'info' },
  ok: { word: 'Within budget', tone: 'positive', icon: 'tick' },
  near: { word: 'Near budget', tone: 'caution', icon: 'alert' },
  over: { word: 'Over budget', tone: 'pen', icon: 'cross' },
};

/** Counts of a kind as shares of its total, for the stacked bar (the numbers are always printed next to it). */
export function kindShares(c: { queued: number; running: number; awaitingReview: number; done: number; failed: number }): { key: string; label: string; count: number; pct: number }[] {
  const rows = [
    { key: 'queued', label: 'Queued', count: c.queued },
    { key: 'running', label: 'Running', count: c.running },
    { key: 'awaitingReview', label: 'Waiting for review', count: c.awaitingReview },
    { key: 'done', label: 'Done', count: c.done },
    { key: 'failed', label: 'Failed', count: c.failed },
  ];
  const total = rows.reduce((a, r) => a + r.count, 0);
  return rows.map((r) => ({ ...r, pct: total ? (r.count / total) * 100 : 0 }));
}

/** Bar heights (0..100) for the 30-day chart; the budget line sits on the same scale. */
export function chartScale(days: CostDay[], budgetMicros: number): { heights: number[]; budgetPct: number | null; maxMicros: number } {
  const peak = Math.max(0, ...days.map((d) => d.costMicros));
  const top = Math.max(peak, budgetMicros || 0) * 1.1;
  if (top <= 0) return { heights: days.map(() => 0), budgetPct: null, maxMicros: 0 };
  return { heights: days.map((d) => (d.costMicros / top) * 100), budgetPct: budgetMicros > 0 ? (budgetMicros / top) * 100 : null, maxMicros: peak };
}

export function costChartSummary(cost: AiCost): string {
  const days = cost.perDay;
  const total = days.reduce((a, d) => a + d.costMicros, 0);
  const peak = days.reduce((a, d) => (d.costMicros > a.costMicros ? d : a), days[0] ?? { day: '', costMicros: 0, jobs: 0 });
  const over = cost.today.budgetMicros > 0 ? days.filter((d) => d.costMicros > cost.today.budgetMicros).length : 0;
  const parts = [`Daily AI cost, last ${days.length} days, total ${formatMicros(total)}`, `peak ${formatMicros(peak.costMicros)} on ${formatDay(peak.day)}`];
  if (cost.today.budgetMicros > 0) parts.push(`budget ${formatMicros(cost.today.budgetMicros)} a day, ${over} day${over === 1 ? '' : 's'} over`);
  return parts.join(', ');
}

/** Average cost of a job that day, for the "cost per paper" figure. */
export function costPerJob(costMicros: number, jobs: number): number | null {
  return jobs > 0 ? Math.round(costMicros / jobs) : null;
}

/* ---- CSV ----------------------------------------------------------------------------------------------------- */

/** One CSV cell. Quotes when needed and defuses spreadsheet formulas (a leading = + - @ becomes text). */
export function csvCell(v: string | number | boolean | null | undefined): string {
  if (v === null || v === undefined) return '';
  let s = String(v);
  if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
export function toCsv(header: string[], rows: (string | number | boolean | null | undefined)[][]): string {
  return [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

/* ---- inputs -------------------------------------------------------------------------------------------------- */

/** Blank is fine (no filter); anything else must be a positive whole number. */
export function parseUserId(text: string): { value?: number; error?: string } {
  const t = text.trim();
  if (!t) return {};
  if (!/^\d+$/.test(t) || Number(t) <= 0 || !Number.isSafeInteger(Number(t))) return { error: 'Enter a user id as a whole number' };
  return { value: Number(t) };
}
export function checkDateRange(from: string, to: string): string | undefined {
  if (from && to && from > to) return 'The start date is after the end date';
  return undefined;
}
