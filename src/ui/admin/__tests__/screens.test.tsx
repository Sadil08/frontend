// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { ToastProvider } from '@/ui/v2';
import { OpsConflictError, adminOpsService } from '@/services/adminOpsService';
import { JobsScreen } from '../jobs';
import { AlertStrip, CostPanel, QueuePanel } from '../panels';
import { ReconciliationPanel, ledgerCsv } from '../credits';
import { DataTable, StatusChip } from '../kit';
import { jobStatus } from '../format';
import { badRecon, calmCost, calmQueue, failedDetail, failedJob, jobsPage, ledgerLine, reviewDetail, reviewJob } from './fixtures';

vi.mock('@/services/adminOpsService', async (orig) => {
  const real = await orig<typeof import('@/services/adminOpsService')>();
  return {
    ...real,
    adminOpsService: { listJobs: vi.fn(), getJob: vi.fn(), retryJob: vi.fn(), cancelJob: vi.fn(), queueHealth: vi.fn(), aiCost: vi.fn(), ledger: vi.fn(), reconciliation: vi.fn() },
  };
});
const svc = vi.mocked(adminOpsService);

beforeEach(() => {
  vi.clearAllMocks();
  svc.listJobs.mockResolvedValue(jobsPage);
  svc.queueHealth.mockResolvedValue(calmQueue);
  svc.getJob.mockImplementation(async (id: string) => (id === failedJob.id ? failedDetail : reviewDetail));
});
afterEach(() => {
  cleanup();
  document.body.style.overflow = '';
});

const withToasts = (ui: React.ReactElement) => render(<ToastProvider>{ui}</ToastProvider>);

describe('status is word + shape, never colour alone (G5)', () => {
  it('every job state renders text and an icon', () => {
    for (const s of ['QUEUED', 'RUNNING', 'AWAITING_REVIEW', 'DONE', 'FAILED'] as const) {
      const { container, unmount } = render(<StatusChip view={jobStatus(s)} />);
      expect(container.textContent?.trim().length).toBeGreaterThan(2);
      expect(container.querySelector('svg')).not.toBeNull();
      unmount();
    }
  });
  it('queue signals and budget carry a word and an icon', () => {
    const q = { ...calmQueue, alerts: { oldestDueTooOld: true, failRateTooHigh: true, aiCircuitOpen: false }, failRateLast1h: 0.4 };
    const { container } = render(<QueuePanel queue={q} />);
    const words = [...container.querySelectorAll('[data-status]')].map((e) => e.textContent);
    expect(words).toEqual(['Slow', 'High', 'OK', 'OK']);
    for (const w of container.querySelectorAll('[data-status]')) expect(w.closest('span.inline-flex')?.querySelector('svg')).not.toBeNull();
    cleanup();
    const over = { ...calmCost, today: { ...calmCost.today, costMicros: 24_000_000, fractionOfBudget: 1.2, overBudget: true } };
    render(<CostPanel cost={over} />);
    expect(screen.getByText('Over budget').parentElement?.querySelector('svg')).not.toBeNull();
    expect(screen.getByRole('meter').getAttribute('aria-valuenow')).toBe('100');
  });
  it('alert strip says all clear, or names each problem', () => {
    const { rerender } = render(<AlertStrip queue={calmQueue} cost={calmCost} />);
    expect(screen.getByText('All clear')).toBeTruthy();
    rerender(<AlertStrip queue={{ ...calmQueue, alerts: { ...calmQueue.alerts, aiCircuitOpen: true } }} cost={calmCost} />);
    expect(screen.getByRole('alert').textContent).toContain('AI service paused');
  });
});

describe('cost chart', () => {
  it('has a text alternative and a table toggle with the 30 days', async () => {
    render(<CostPanel cost={calmCost} />);
    expect(screen.getByRole('img').getAttribute('aria-label')).toContain('Daily AI cost, last 30 days');
    await userEvent.click(screen.getByRole('button', { name: 'Show as table' }));
    expect(screen.queryByRole('img')).toBeNull();
    const table = screen.getByRole('table', { name: 'Daily AI cost' });
    expect(within(table).getAllByRole('row')).toHaveLength(31);
  });
});

describe('data table', () => {
  it('keeps table roles and labels every cell for the card layout', () => {
    render(<DataTable caption="Things" columns={[{ key: 'a', header: 'Alpha', cell: (r: { a: string }) => r.a, primary: true }, { key: 'b', header: 'Beta', cell: () => 'x' }]} rows={[{ a: 'one' }]} rowKey={(r) => r.a} />);
    expect(screen.getByRole('table', { name: 'Things' })).toBeTruthy();
    expect(screen.getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Alpha', 'Beta']);
    expect(screen.getByRole('cell', { name: 'x' }).getAttribute('data-label')).toBe('Beta');
  });
});

describe('jobs monitor: retry and cancel always confirm', () => {
  it('lists jobs and opens the drawer; never renders answer content fields', async () => {
    withToasts(<JobsScreen />);
    await screen.findByRole('table', { name: 'Jobs, newest first' });
    expect(svc.listJobs).toHaveBeenCalledWith({ page: 0, size: 20 });
    await userEvent.click(screen.getByRole('button', { name: `Open job ${failedJob.id.slice(0, 8)}` }));
    const dialog = await screen.findByRole('dialog');
    await within(dialog).findByTestId('job-detail');
    expect(within(dialog).getByText('Model returned invalid JSON')).toBeTruthy();
    expect(within(dialog).getByText(/never shown here/i)).toBeTruthy();
    expect(dialog.textContent).not.toMatch(/params|output_json|answerText/i);
  });

  it('retry: first click only opens the confirm step, nothing is sent until confirmed, the reason is passed', async () => {
    svc.retryJob.mockResolvedValue({ jobId: failedJob.id, action: 'RETRY', state: 'QUEUED', refunded: false });
    withToasts(<JobsScreen />);
    await screen.findByRole('table', { name: 'Jobs, newest first' });
    await userEvent.click(screen.getByRole('button', { name: `Open job ${failedJob.id.slice(0, 8)}` }));
    await userEvent.click(await screen.findByRole('button', { name: 'Retry…' }));
    expect(svc.retryJob).not.toHaveBeenCalled();
    expect(screen.getByTestId('confirm-panel').textContent).toContain('audit log');
    await userEvent.type(screen.getByLabelText(/Reason/), 'model outage, retrying');
    await userEvent.click(screen.getByRole('button', { name: 'Retry job' }));
    await waitFor(() => expect(svc.retryJob).toHaveBeenCalledWith(failedJob.id, 'model outage, retrying'));
    await screen.findByText('Job queued again');
  });

  it('cancel is a danger action with its own confirm and can be backed out of', async () => {
    withToasts(<JobsScreen />);
    await screen.findByRole('table', { name: 'Jobs, newest first' });
    await userEvent.click(screen.getByRole('button', { name: `Open job ${reviewJob.id.slice(0, 8)}` }));
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel job…' }));
    expect(screen.queryByRole('button', { name: 'Retry…' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Keep running' }));
    expect(svc.cancelJob).not.toHaveBeenCalled();
    expect(await screen.findByRole('button', { name: 'Cancel job…' })).toBeTruthy();
  });

  it('a done job offers neither action', async () => {
    svc.getJob.mockResolvedValue({ ...failedDetail, state: 'DONE', errorCode: null, lastError: null });
    withToasts(<JobsScreen initialJob="x" />);
    await screen.findByTestId('job-detail');
    expect(screen.queryByRole('button', { name: /Retry|Cancel job/ })).toBeNull();
  });

  it('a 409 is shown in the confirm step in plain words and the drawer refreshes', async () => {
    svc.cancelJob.mockRejectedValue(new OpsConflictError('cancel'));
    withToasts(<JobsScreen initialJob={reviewJob.id} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel job…' }));
    await userEvent.click(screen.getByRole('button', { name: 'Cancel job' }));
    await screen.findByText(/cannot be cancelled now/);
    await waitFor(() => expect(svc.getJob.mock.calls.length).toBeGreaterThan(1));
  });

  it('rejects a bad user id without calling the server', async () => {
    withToasts(<JobsScreen />);
    await screen.findByRole('table', { name: 'Jobs, newest first' });
    svc.listJobs.mockClear();
    await userEvent.type(screen.getByLabelText('User id'), 'abc');
    await userEvent.click(screen.getByRole('button', { name: 'Apply filters' }));
    expect(screen.getByText('Enter a user id as a whole number')).toBeTruthy();
    expect(svc.listJobs).not.toHaveBeenCalled();
  });
});

describe('credits', () => {
  it('shows ledger findings with a word and an icon, and the all-clear state', async () => {
    svc.reconciliation.mockResolvedValueOnce(badRecon);
    render(<ReconciliationPanel />);
    await userEvent.click(screen.getByRole('button', { name: 'Run check' }));
    const res = await screen.findByTestId('recon-result');
    expect(res.textContent).toContain('1 finding need a look');
    expect(within(res).getByText('Negative balance').closest('span.inline-flex')?.querySelector('svg')).not.toBeNull();
    svc.reconciliation.mockResolvedValueOnce({ ...badRecon, ok: true, mismatchCount: 0, mismatches: [] });
    await userEvent.click(screen.getByRole('button', { name: 'Run check' }));
    await screen.findByText('Ledger is consistent');
  });
  it('passes the user id to the check', async () => {
    svc.reconciliation.mockResolvedValue({ ...badRecon, ok: true, mismatches: [], mismatchCount: 0 });
    render(<ReconciliationPanel />);
    await userEvent.type(screen.getByLabelText(/Only this user id/), '9');
    await userEvent.click(screen.getByRole('button', { name: 'Run check' }));
    await waitFor(() => expect(svc.reconciliation).toHaveBeenCalledWith(9));
  });
  it('exports the visible page as CSV without answer data', () => {
    const csv = ledgerCsv([ledgerLine, { ...ledgerLine, id: 2, userEmail: '=cmd@x.test' }]);
    expect(csv.split('\r\n')[0]).toBe('id,time,user id,user email,kind,change,reason,job');
    expect(csv).toContain(",-1,MARK_HOLD,");
    expect(csv).toContain("'=cmd@x.test");
  });
});

describe('v2 admin code uses tokens only', () => {
  it('no hex colours, rgb() literals or raw palette classes', () => {
    const walk = (d: string): string[] =>
      readdirSync(d).flatMap((n) => {
        const p = join(d, n);
        if (statSync(p).isDirectory()) return n === '__tests__' ? [] : walk(p);
        return /\.(tsx?|css)$/.test(n) ? [p] : [];
      });
    const files = walk(join(process.cwd(), 'src/ui/admin'));
    expect(files.length).toBeGreaterThan(8);
    const bad: string[] = [];
    for (const f of files) {
      const src = readFileSync(f, 'utf8').replace(/rgb\(var\(--[a-z0-9-]+\)(?:\s*\/\s*[0-9.]+)?\)/g, '');
      for (const re of [/#[0-9a-fA-F]{3,8}\b/, /\brgba?\(/, /\bhsla?\(/, /\b(?:bg|text|border|ring|outline|from|to|fill|stroke)-(?:gray|slate|zinc|neutral|stone|blue|red|green|yellow|amber|indigo|purple|violet|primary|secondary|success|warning|danger|white|black)\b/]) {
        const m = src.match(re);
        if (m) bad.push(`${f}: ${m[0]}`);
      }
    }
    expect(bad).toEqual([]);
  });
});
