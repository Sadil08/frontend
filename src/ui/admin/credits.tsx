'use client';

/** Credits ledger (append-only list) and the reconciliation check. Granting and refunding AI credits is on the AI credits screen. */
import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { Button, Callout, Chip, Input } from '@/ui/v2';
import { adminOpsService, type LedgerLine, type LedgerQuery, type Mismatch, type Reconciliation } from '@/services/adminOpsService';
import { ApiError } from '@/services/apiErrors';
import { checkDateRange, formatDateTime, formatDelta, humanise, parseUserId, toCsv } from './format';
import { DataTable, Empty, ErrorBox, Loading, PageHeader, Pager, Panel, SelectField, useLoad, type Column } from './kit';

const KIND_OPTIONS = [
  { value: '', label: 'Any kind' },
  { value: 'PAPER', label: 'Paper credits' },
  { value: 'VIDEO', label: 'Video credits' },
  { value: 'AI', label: 'AI credits' },
];

const MISMATCH_LABEL: Record<string, string> = {
  NEGATIVE_BALANCE: 'Negative balance',
  HOLD_MISSING: 'Credit hold missing',
  FAILED_JOB_NOT_REFUNDED: 'Failed job not refunded',
};
const KIND_NAME: Record<string, string> = { PAPER: 'Paper', VIDEO: 'Video', AI: 'AI' };

/** The ledger counts AI credits in hundredths. */
export const credited = (kind: string | null, amount: number): number => (kind === 'AI' ? amount / 100 : amount);

export const mismatchLabel = (t: string): string => MISMATCH_LABEL[t] ?? humanise(t);

export function ledgerCsv(rows: LedgerLine[]): string {
  return toCsv(['id', 'time', 'user id', 'user email', 'kind', 'change', 'reason', 'job'], rows.map((r) => [r.id, r.createdAt, r.userId, r.userEmail, r.kind, credited(r.kind, r.delta), r.reason, r.jobId]));
}

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

const ledgerColumns: Column<LedgerLine>[] = [
  { key: 'time', header: 'Time', primary: true, cell: (l) => formatDateTime(l.createdAt) },
  { key: 'user', header: 'User', cell: (l) => l.userEmail, wide: true },
  { key: 'kind', header: 'Kind', cell: (l) => KIND_NAME[l.kind] ?? l.kind },
  {
    key: 'delta',
    header: 'Change',
    numeric: true,
    cell: (l) => (
      <strong className="tabular-nums">
        {formatDelta(credited(l.kind, l.delta))}
        <span className="v2-sr-only">{l.delta > 0 ? ' credit added' : l.delta < 0 ? ' credit spent' : ''}</span>
      </strong>
    ),
  },
  { key: 'reason', header: 'Reason', cell: (l) => <span className="adm-mono">{l.reason}</span> },
  {
    key: 'job',
    header: 'Job',
    cell: (l) =>
      l.jobId ? (
        <Link href={`/admin/jobs?job=${encodeURIComponent(l.jobId)}`} className="v2-focus adm-mono inline-flex min-h-[44px] items-center text-accent underline">
          {l.jobId.slice(0, 8)}
        </Link>
      ) : (
        <span className="text-ink-soft">None</span>
      ),
  },
];

const mismatchColumns: Column<Mismatch>[] = [
  {
    key: 'type',
    header: 'Finding',
    primary: true,
    cell: (m) => (
      <Chip tone="pen" icon="cross">
        <span data-status={mismatchLabel(m.type)}>{mismatchLabel(m.type)}</span>
      </Chip>
    ),
  },
  { key: 'user', header: 'User', cell: (m) => m.userEmail, wide: true },
  { key: 'kind', header: 'Kind', cell: (m) => (m.kind ? (KIND_NAME[m.kind] ?? m.kind) : '–') },
  { key: 'sum', header: 'Ledger sum', numeric: true, cell: (m) => (m.ledgerSum === null ? '–' : formatDelta(credited(m.kind, m.ledgerSum))) },
  {
    key: 'job',
    header: 'Job',
    cell: (m) =>
      m.jobId ? (
        <Link href={`/admin/jobs?job=${encodeURIComponent(m.jobId)}`} className="v2-focus adm-mono inline-flex min-h-[44px] items-center text-accent underline">
          {m.jobId.slice(0, 8)}
        </Link>
      ) : (
        '–'
      ),
  },
  { key: 'detail', header: 'Detail', cell: (m) => m.detail, wide: true },
];

export function ReconciliationPanel() {
  const [user, setUser] = useState('');
  const [userError, setUserError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Reconciliation>();
  const [error, setError] = useState<ApiError>();

  const run = async (e: FormEvent) => {
    e.preventDefault();
    const u = parseUserId(user);
    setUserError(u.error);
    if (u.error) return;
    setBusy(true);
    setError(undefined);
    try {
      setResult(await adminOpsService.reconciliation(u.value));
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError('Something went wrong. Please try again.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Panel title="Ledger check" id="reconciliation">
      <p className="mb-3 text-ink-soft">A balance is the sum of a user&apos;s ledger lines, so it cannot differ from itself. This check finds the ways that sum can be wrong. It is read-only and limited to 6 runs a minute.</p>
      <form onSubmit={run} className="adm-filters mb-3" aria-label="Ledger check" noValidate>
        <Input label="Only this user id (optional)" inputMode="numeric" value={user} onChange={(e) => setUser(e.target.value)} error={userError} autoComplete="off" />
        <div>
          <Button type="submit" loading={busy} loadingLabel="Checking">
            Run check
          </Button>
        </div>
      </form>
      {error ? <ErrorBox error={error} what="the check" /> : null}
      {result ? (
        <div className="flex flex-col gap-3" data-testid="recon-result">
          {result.ok ? (
            <Callout tone="positive" title="Ledger is consistent">
              No problems in {result.accountsChecked} accounts and {result.jobsChecked} jobs. Checked {formatDateTime(result.generatedAt)}.
            </Callout>
          ) : (
            <Callout tone="pen" title={`${result.mismatchCount} ${result.mismatchCount === 1 ? 'finding' : 'findings'} need a look`}>
              Checked {result.accountsChecked} accounts and {result.jobsChecked} jobs on {formatDateTime(result.generatedAt)}.
            </Callout>
          )}
          {result.truncated ? (
            <Callout tone="caution" title="Showing the first 200 findings">
              There are more. Fix these and run the check again.
            </Callout>
          ) : null}
          {result.mismatches.length ? <DataTable caption="Ledger findings" columns={mismatchColumns} rows={result.mismatches} rowKey={(m) => `${m.type}-${m.userId}-${m.jobId ?? ''}-${m.kind ?? ''}`} /> : null}
          <p className="text-step--1 text-ink-soft">{result.note}</p>
        </div>
      ) : null}
    </Panel>
  );
}

interface Draft {
  user: string;
  kind: string;
  reason: string;
  from: string;
  to: string;
}
const EMPTY: Draft = { user: '', kind: '', reason: '', from: '', to: '' };

export function CreditsScreen() {
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [applied, setApplied] = useState<LedgerQuery>({});
  const [page, setPage] = useState(0);
  const [errors, setErrors] = useState<{ user?: string; range?: string }>({});
  const list = useLoad(() => adminOpsService.ledger({ ...applied, page, size: 20 }), JSON.stringify([applied, page]));
  const data = list.data;
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<ApiError>();
  /** The server builds the file (up to 10,000 lines) and records the export in the audit log. */
  const exportAll = async () => {
    setExporting(true);
    setExportError(undefined);
    try {
      download('credit-ledger.csv', await adminOpsService.ledgerCsv(applied));
    } catch (err) {
      setExportError(err instanceof ApiError ? err : new ApiError('Something went wrong. Please try again.'));
    } finally {
      setExporting(false);
    }
  };
  const set = (k: keyof Draft) => (e: { target: { value: string } }) => setDraft((d) => ({ ...d, [k]: e.target.value }));

  const apply = (e: FormEvent) => {
    e.preventDefault();
    const u = parseUserId(draft.user);
    const range = checkDateRange(draft.from, draft.to);
    setErrors({ user: u.error, range });
    if (u.error || range) return;
    setPage(0);
    setApplied({ userId: u.value, kind: (draft.kind || undefined) as LedgerQuery['kind'], reason: draft.reason.trim() || undefined, from: draft.from || undefined, to: draft.to || undefined });
  };

  return (
    <>
      <PageHeader eyebrow="Money" title="Credits ledger">
        <Button variant="secondary" disabled={!data?.content.length} onClick={() => data && download(`credit-ledger-page-${page + 1}.csv`, ledgerCsv(data.content))}>
          Export this page (CSV)
        </Button>
        <Button variant="secondary" loading={exporting} loadingLabel="Preparing" disabled={!data?.content.length} onClick={exportAll}>
          Export all matching (CSV)
        </Button>
      </PageHeader>
      {exportError ? <ErrorBox error={exportError} what="the export" onRetry={exportAll} /> : null}
      <ReconciliationPanel />
      <Panel title="Filters">
        <form onSubmit={apply} className="flex flex-col gap-3" aria-label="Ledger filters" noValidate>
          <div className="adm-filters">
            <Input label="User id" inputMode="numeric" value={draft.user} onChange={set('user')} error={errors.user} autoComplete="off" />
            <SelectField label="Kind" value={draft.kind} onChange={set('kind')} options={KIND_OPTIONS} />
            <Input label="Reason" value={draft.reason} onChange={set('reason')} hint="For example MARK_HOLD" autoComplete="off" />
            <Input label="From" type="date" value={draft.from} onChange={set('from')} error={errors.range} />
            <Input label="To (inclusive)" type="date" value={draft.to} onChange={set('to')} />
          </div>
          <div className="adm-actions">
            <Button type="submit">Apply filters</Button>
            <Button
              type="button"
              variant="quiet"
              onClick={() => {
                setDraft(EMPTY);
                setErrors({});
                setPage(0);
                setApplied({});
              }}
            >
              Clear
            </Button>
          </div>
        </form>
      </Panel>
      <Panel title="Ledger" aside={<span className="text-step--1 text-ink-soft">Append-only, newest first</span>}>
        {list.error && !data ? <ErrorBox error={list.error} what="the ledger" onRetry={list.reload} /> : null}
        {list.loading && !data ? <Loading what="the ledger" /> : null}
        {data && data.content.length === 0 ? <Empty title="No ledger lines match">Change or clear the filters to see more.</Empty> : null}
        {data && data.content.length > 0 ? (
          <>
            <DataTable caption="Credit ledger" columns={ledgerColumns} rows={data.content} rowKey={(l) => l.id} />
            <Pager page={page} totalPages={data.totalPages} totalElements={data.totalElements} onPage={setPage} noun="lines" />
          </>
        ) : null}
      </Panel>
    </>
  );
}
