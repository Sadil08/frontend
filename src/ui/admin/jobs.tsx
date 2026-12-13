'use client';

/** Uploads and jobs monitor: filters, table (cards on phones), detail drawer with retry and cancel behind a confirm step. */
import { useEffect, useState, type FormEvent } from 'react';
import { Button, Callout, Input, Sheet, useToast } from '@/ui/v2';
import { ApiError } from '@/services/apiErrors';
import { adminOpsService, JOB_KINDS, JOB_STATES, MAX_REASON, type JobKind, type JobState, type JobsQuery, type OpsJobDetail, type OpsJobSummary } from '@/services/adminOpsService';
import { checkDateRange, formatDateTime, formatMicros, jobActions, kindLabel, parseUserId, stepLabel, stepStatus } from './format';
import { AlertStrip } from './panels';
import { ConfirmPanel, DataTable, Empty, ErrorBox, JobChip, Loading, PageHeader, Pager, Panel, SelectField, StatusChip, useLoad, type Column } from './kit';

const STATE_OPTIONS = [{ value: '', label: 'Any state' }, ...JOB_STATES.map((s) => ({ value: s, label: s === 'AWAITING_REVIEW' ? 'Waiting for review' : s.charAt(0) + s.slice(1).toLowerCase() }))];
const KIND_OPTIONS = [{ value: '', label: 'Any kind' }, ...JOB_KINDS.map((k) => ({ value: k, label: kindLabel(k) }))];

export function shortId(id: string): string {
  return id.length > 8 ? id.slice(0, 8) : id;
}

export function jobColumns(onOpen: (j: OpsJobSummary) => void, compact = false): Column<OpsJobSummary>[] {
  const cols: Column<OpsJobSummary>[] = [
    {
      key: 'id',
      header: 'Job',
      primary: true,
      cell: (j) => (
        <Button variant="quiet" className="adm-mono !min-h-[44px] !min-w-[44px] whitespace-nowrap !px-2" aria-label={`Open job ${shortId(j.id)}`} onClick={() => onOpen(j)}>
          {shortId(j.id)}
        </Button>
      ),
    },
    { key: 'user', header: 'User', cell: (j) => j.userEmail, wide: true },
    { key: 'paper', header: 'Paper', cell: (j) => `#${j.paperId}` },
    {
      key: 'kind',
      header: 'Kind and stage',
      cell: (j) => (
        <span>
          {kindLabel(j.kind)}
          <span className="block text-ink-soft">{stepLabel(j.step)}</span>
        </span>
      ),
    },
    { key: 'status', header: 'Status', cell: (j) => <JobChip state={j.state} errorCode={j.errorCode} /> },
    { key: 'created', header: 'Created', cell: (j) => formatDateTime(j.createdAt) },
    { key: 'cost', header: 'Cost', cell: (j) => formatMicros(j.costMicros), numeric: true },
  ];
  return compact ? cols.filter((c) => ['id', 'user', 'kind', 'status', 'cost'].includes(c.key)) : cols;
}

/* ---- drawer -------------------------------------------------------------------------------------------------- */

type Mode = 'detail' | 'retry' | 'cancel';

export function JobDrawer({ jobId, onClose, onChanged }: { jobId: string | null; onClose: () => void; onChanged: () => void }) {
  const detail = useLoad<OpsJobDetail | null>(() => (jobId ? adminOpsService.getJob(jobId) : Promise.resolve(null)), jobId ?? 'none');
  const [mode, setMode] = useState<Mode>('detail');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const toast = useToast();
  useEffect(() => {
    setMode('detail');
    setError(undefined);
  }, [jobId]);

  const job = detail.data;
  const act = async (kind: 'retry' | 'cancel', reason: string) => {
    if (!jobId) return;
    setBusy(true);
    setError(undefined);
    try {
      const r = kind === 'retry' ? await adminOpsService.retryJob(jobId, reason) : await adminOpsService.cancelJob(jobId, reason);
      toast.push({
        tone: 'positive',
        title: kind === 'retry' ? 'Job queued again' : 'Job cancelled',
        body: kind === 'cancel' ? (r.refunded ? 'The held credit was returned.' : 'No credit was held, so nothing was refunded.') : r.refunded ? 'A credit had already been refunded.' : undefined,
      });
      setMode('detail');
      detail.reload();
      onChanged();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Something went wrong. Please try again.');
      if (e instanceof ApiError && e.status === 409) {
        detail.reload();
        onChanged();
      }
    } finally {
      setBusy(false);
    }
  };

  const title = `Job ${jobId ? shortId(jobId) : ''}`;
  return (
    <Sheet open={jobId !== null} onClose={onClose} title={title}>
      {detail.loading && !job ? <Loading what="job" /> : null}
      {detail.error && !job ? <ErrorBox error={detail.error} what="the job" onRetry={detail.reload} /> : null}
      {job && mode === 'detail' ? <JobDetailBody job={job} onRetry={() => setMode('retry')} onCancel={() => setMode('cancel')} /> : null}
      {job && mode === 'retry' ? (
        <ConfirmPanel
          title="Retry this job?"
          consequence={
            <>
              <p>
                The job goes back to the queue at <strong>{stepLabel(job.step)}</strong> with its attempts reset. Earlier step results are kept.
              </p>
              <p className="mt-2">{job.creditHeld ? 'The credit stays held.' : 'The credit was already refunded, so the retry is free.'} The paper moves back to its working state. This is written to the audit log.</p>
            </>
          }
          confirmLabel="Retry job"
          reasonMax={MAX_REASON}
          busy={busy}
          error={error}
          onConfirm={(r) => act('retry', r)}
          onBack={() => {
            setError(undefined);
            setMode('detail');
          }}
          backLabel="Keep as it is"
        />
      ) : null}
      {job && mode === 'cancel' ? (
        <ConfirmPanel
          title="Cancel this job?"
          consequence={
            <>
              <p>
                The job stops and is marked <strong>Failed (cancelled)</strong>.{job.state === 'RUNNING' ? ' The worker stops at its next write.' : ''} The student will not get a result for this run.
              </p>
              <p className="mt-2">{job.creditHeld ? 'The held credit is refunded once, even if this is pressed twice.' : 'No credit is held, so nothing is refunded.'} This is written to the audit log.</p>
            </>
          }
          confirmLabel="Cancel job"
          danger
          reasonMax={MAX_REASON}
          busy={busy}
          error={error}
          onConfirm={(r) => act('cancel', r)}
          onBack={() => {
            setError(undefined);
            setMode('detail');
          }}
          backLabel="Keep running"
        />
      ) : null}
    </Sheet>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-step--1 text-ink-soft">{label}</dt>
      <dd className="break-words font-semibold tabular-nums">{children}</dd>
    </div>
  );
}

function JobDetailBody({ job, onRetry, onCancel }: { job: OpsJobDetail; onRetry: () => void; onCancel: () => void }) {
  const can = jobActions(job);
  return (
    <div className="flex flex-col gap-4" data-testid="job-detail">
      <div className="flex flex-wrap items-center gap-3">
        <JobChip state={job.state} errorCode={job.errorCode} />
        <span className="text-ink-soft">{kindLabel(job.kind)}, stage {stepLabel(job.step)}</span>
      </div>
      {job.lastError ? (
        <Callout tone="pen" title={job.errorCode === 'CANCELLED' ? 'Cancelled by an administrator' : `Failed${job.errorCode ? ` (${job.errorCode})` : ''}`}>
          {job.lastError}
        </Callout>
      ) : null}
      <dl className="grid grid-cols-2 gap-3">
        <Fact label="User">{job.userEmail}</Fact>
        <Fact label="Paper">#{job.paperId}</Fact>
        <Fact label="Cost">{formatMicros(job.costMicros)}</Fact>
        <Fact label="Attempts">{job.attempts}{job.deferCount ? `, deferred ${job.deferCount}` : ''}</Fact>
        <Fact label="Created">{formatDateTime(job.createdAt)}</Fact>
        <Fact label="Updated">{formatDateTime(job.updatedAt)}</Fact>
        <Fact label="Started">{formatDateTime(job.startedAt)}</Fact>
        <Fact label="Finished">{formatDateTime(job.finishedAt)}</Fact>
        <Fact label="Credit">{job.creditHeld ? 'Held' : 'Not held'}</Fact>
        <Fact label="Worker">{job.lockedBy ? `${job.lockedBy} until ${formatDateTime(job.lockedUntil)}` : 'None'}</Fact>
      </dl>
      <section aria-labelledby="steps-h">
        <h3 id="steps-h" className="mb-1 font-semibold">
          Stages
        </h3>
        <ol className="adm-list">
          {job.steps.map((s) => (
            <li key={s.step}>
              <span>{stepLabel(s.step)}</span>
              <span className="flex items-center gap-2">
                {s.completedAt ? <span className="text-step--1 text-ink-soft">{formatDateTime(s.completedAt)}</span> : null}
                <StatusChip view={stepStatus(s.status)} />
              </span>
            </li>
          ))}
          {!job.steps.length ? <li className="text-ink-soft">No stage information.</li> : null}
        </ol>
      </section>
      <section aria-labelledby="ce-h">
        <h3 id="ce-h" className="mb-1 font-semibold">
          Credit events
        </h3>
        <ul className="adm-list">
          {job.creditEvents.map((c, i) => (
            <li key={`${c.reason}-${i}`}>
              <span className="adm-mono">{c.reason}</span>
              <span className="tabular-nums">
                {c.delta > 0 ? `+${c.delta}` : c.delta < 0 ? `−${Math.abs(c.delta)}` : '0'} <span className="text-ink-soft">{formatDateTime(c.at)}</span>
              </span>
            </li>
          ))}
          {!job.creditEvents.length ? <li className="text-ink-soft">None.</li> : null}
        </ul>
      </section>
      <p className="text-step--1 text-ink-soft">Answers, images and model output are never shown here.</p>
      <div className="adm-actions">
        {can.retry ? <Button onClick={onRetry}>Retry…</Button> : null}
        {can.cancel ? (
          <Button variant="danger" onClick={onCancel}>
            Cancel job…
          </Button>
        ) : null}
        {!can.retry && !can.cancel ? <p className="text-ink-soft">This job is {job.state === 'DONE' ? 'done' : 'finished'}, so there is nothing to retry or cancel.</p> : null}
      </div>
    </div>
  );
}

/* ---- screen -------------------------------------------------------------------------------------------------- */

interface Draft {
  state: string;
  kind: string;
  user: string;
  from: string;
  to: string;
}
const EMPTY: Draft = { state: '', kind: '', user: '', from: '', to: '' };

export function JobsScreen({ initialUser, initialJob }: { initialUser?: string; initialJob?: string }) {
  const [draft, setDraft] = useState<Draft>({ ...EMPTY, user: initialUser ?? '' });
  const [applied, setApplied] = useState<JobsQuery>(() => {
    const u = parseUserId(initialUser ?? '');
    return u.value ? { userId: u.value } : {};
  });
  const [page, setPage] = useState(0);
  const [errors, setErrors] = useState<{ user?: string; range?: string }>({});
  const [open, setOpen] = useState<string | null>(initialJob ?? null);

  const key = JSON.stringify([applied, page]);
  const list = useLoad(() => adminOpsService.listJobs({ ...applied, page, size: 20 }), key);
  const queue = useLoad(() => adminOpsService.queueHealth(), 'q');

  const apply = (e: FormEvent) => {
    e.preventDefault();
    const u = parseUserId(draft.user);
    const range = checkDateRange(draft.from, draft.to);
    setErrors({ user: u.error, range });
    if (u.error || range) return;
    setPage(0);
    setApplied({ state: (draft.state || undefined) as JobState | undefined, kind: (draft.kind || undefined) as JobKind | undefined, userId: u.value, from: draft.from || undefined, to: draft.to || undefined });
  };
  const clear = () => {
    setDraft(EMPTY);
    setErrors({});
    setPage(0);
    setApplied({});
  };
  const set = (k: keyof Draft) => (e: { target: { value: string } }) => setDraft((d) => ({ ...d, [k]: e.target.value }));
  const data = list.data;

  return (
    <>
      <PageHeader eyebrow="Operations" title="Uploads and jobs">
        <Button
          variant="secondary"
          onClick={() => {
            list.reload();
            queue.reload();
          }}
        >
          Refresh
        </Button>
      </PageHeader>
      <AlertStrip queue={queue.data} />
      <Panel title="Filters">
        <form onSubmit={apply} className="flex flex-col gap-3" aria-label="Job filters" noValidate>
          <div className="adm-filters">
            <SelectField label="State" value={draft.state} onChange={set('state')} options={STATE_OPTIONS} />
            <SelectField label="Kind" value={draft.kind} onChange={set('kind')} options={KIND_OPTIONS} />
            <Input label="User id" inputMode="numeric" value={draft.user} onChange={set('user')} error={errors.user} autoComplete="off" />
            <Input label="Created from" type="date" value={draft.from} onChange={set('from')} error={errors.range} />
            <Input label="Created to (inclusive)" type="date" value={draft.to} onChange={set('to')} />
          </div>
          <div className="adm-actions">
            <Button type="submit">Apply filters</Button>
            <Button type="button" variant="quiet" onClick={clear}>
              Clear
            </Button>
          </div>
        </form>
      </Panel>
      <Panel title="Jobs" aside={list.loading && data ? <span className="text-step--1 text-ink-soft">Updating…</span> : undefined}>
        {list.error && !data ? <ErrorBox error={list.error} what="jobs" onRetry={list.reload} /> : null}
        {list.loading && !data ? <Loading what="jobs" /> : null}
        {data && data.content.length === 0 ? <Empty title="No jobs match">Change or clear the filters to see more.</Empty> : null}
        {data && data.content.length > 0 ? (
          <>
            <DataTable caption="Jobs, newest first" columns={jobColumns((j) => setOpen(j.id))} rows={data.content} rowKey={(j) => j.id} />
            <Pager page={page} totalPages={data.totalPages} totalElements={data.totalElements} onPage={setPage} noun="jobs" />
          </>
        ) : null}
        {list.error && data ? <ErrorBox error={list.error} what="jobs" onRetry={list.reload} /> : null}
      </Panel>
      <p className="text-step--1 text-ink-soft">Retry and cancel are written to the audit log with your reason.</p>
      <JobDrawer jobId={open} onClose={() => setOpen(null)} onChanged={() => {
        list.reload();
        queue.reload();
      }} />
    </>
  );
}
