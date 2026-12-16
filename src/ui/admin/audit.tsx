'use client';

/** The admin audit log: who changed or looked at what, newest first. Read-only; the server refuses any change to it. */
import { useState, type FormEvent } from 'react';
import { Button, Input } from '@/ui/v2';
import { adminOpsService, type AuditLine, type AuditQuery } from '@/services/adminOpsService';
import { checkDateRange, formatDateTime, humanise, parseUserId } from './format';
import { DataTable, Empty, ErrorBox, Loading, PageHeader, Pager, Panel, SelectField, useLoad, type Column } from './kit';

const ACTIONS = [
  { value: '', label: 'Any action' },
  { value: 'AI_GRANT', label: 'AI credits given' },
  { value: 'AI_REFUND', label: 'AI credits taken back' },
  { value: 'AI_MARGIN', label: 'Margin changed' },
  { value: 'JOB_RETRY', label: 'Job retried' },
  { value: 'JOB_CANCEL', label: 'Job cancelled' },
  { value: 'LEDGER_EXPORT', label: 'Ledger exported' },
  { value: 'CREATE_ADMIN', label: 'Admin account created' },
  { value: 'UPDATE_PRICE_PER_PAPER', label: 'Price per paper changed' },
  { value: 'GRANT_BUNDLE_ACCESS', label: 'Bundle given to a user' },
  { value: 'REVOKE_BUNDLE_ACCESS', label: 'Bundle taken from a user' },
  { value: 'VIEW_USERS', label: 'User list viewed' },
  { value: 'VIEW_LEDGER', label: 'Ledger viewed' },
];
export const actionLabel = (a: string): string => ACTIONS.find((x) => x.value === a)?.label ?? humanise(a);

/** Short details are shown whole; a long one (what was sent) is folded away so rows stay readable. */
function Detail({ text }: { text: string | null }) {
  if (!text) return <>–</>;
  if (text.length <= 120) return <span className="break-words">{text}</span>;
  return (
    <details className="min-w-0">
      <summary className="v2-focus flex min-h-[44px] cursor-pointer flex-wrap items-center gap-x-2 rounded-t-sm">
        <span className="break-all">{text.slice(0, 80)}…</span>
        <span className="font-semibold text-accent">Show all</span>
      </summary>
      <p className="break-all">{text}</p>
    </details>
  );
}

const columns: Column<AuditLine>[] = [
  { key: 'time', header: 'Time', primary: true, cell: (l) => formatDateTime(l.createdAt) },
  { key: 'admin', header: 'Admin', cell: (l) => l.adminEmail ?? `user ${l.adminUserId}`, wide: true },
  { key: 'action', header: 'Action', cell: (l) => actionLabel(l.action) },
  { key: 'target', header: 'Target', cell: (l) => <span className="adm-mono break-all">{l.targetId === '-' ? l.targetType : `${l.targetType} ${l.targetId}`}</span> },
  { key: 'from', header: 'From', cell: (l) => <span className={l.ip && l.ip.length <= 15 ? 'adm-mono whitespace-nowrap' : 'adm-mono break-all'}>{l.ip ?? '–'}</span> },
  { key: 'detail', header: 'Detail', cell: (l) => <Detail text={l.detail} />, wide: true },
];

export function AuditScreen() {
  const [action, setAction] = useState('');
  const [admin, setAdmin] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [errors, setErrors] = useState<{ admin?: string; range?: string }>({});
  const [applied, setApplied] = useState<AuditQuery>({});
  const [page, setPage] = useState(0);
  const list = useLoad(() => adminOpsService.auditLog({ ...applied, page, size: 20 }), JSON.stringify([applied, page]));
  const data = list.data;

  const apply = (e: FormEvent) => {
    e.preventDefault();
    const u = parseUserId(admin);
    const range = checkDateRange(from, to);
    setErrors({ admin: u.error, range });
    if (u.error || range) return;
    setPage(0);
    setApplied({ action: action || undefined, adminId: u.value, from: from || undefined, to: to || undefined });
  };

  return (
    <>
      <PageHeader eyebrow="System" title="Audit log" />
      <Panel title="Filters">
        <form onSubmit={apply} className="flex flex-col gap-3" aria-label="Audit filters" noValidate>
          <div className="adm-filters">
            <SelectField label="Action" value={action} onChange={(e) => setAction(e.target.value)} options={ACTIONS} />
            <Input label="Admin user id" inputMode="numeric" value={admin} onChange={(e) => setAdmin(e.target.value)} error={errors.admin} autoComplete="off" />
            <Input label="From" type="date" value={from} onChange={(e) => setFrom(e.target.value)} error={errors.range} />
            <Input label="To (inclusive)" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
          <div>
            <Button type="submit">Apply filters</Button>
          </div>
        </form>
      </Panel>
      <Panel title="Actions" aside={<span className="text-step--1 text-ink-soft">Append-only, newest first</span>}>
        {list.error && !data ? <ErrorBox error={list.error} what="the audit log" onRetry={list.reload} /> : null}
        {list.loading && !data ? <Loading what="the audit log" /> : null}
        {data && data.content.length === 0 ? <Empty title="Nothing logged yet">Admin changes, and looks at people&apos;s data, appear here.</Empty> : null}
        {data && data.content.length > 0 ? (
          <>
            <DataTable caption="Admin audit log" columns={columns} rows={data.content} rowKey={(l) => l.id} />
            <Pager page={page} totalPages={data.totalPages} totalElements={data.totalElements} onPage={setPage} noun="actions" />
          </>
        ) : null}
      </Panel>
    </>
  );
}
