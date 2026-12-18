'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Button, Card, ButtonLink } from '@/ui/v2';
import { adminService } from '@/services/adminService';
import { adminOpsService, type AiCost, type OpsJobSummary, type QueueHealth } from '@/services/adminOpsService';
import { costPerJob, formatMicros, formatDuration } from './format';
import { AlertStrip, CostPanel, QueuePanel } from './panels';
import { JobDrawer, jobColumns } from './jobs';
import { DataTable, Empty, ErrorBox, Loading, PageHeader, Panel, useLoad } from './kit';

function Kpi({ label, value, note, href }: { label: string; value: string; note?: string; href?: string }) {
  const body = (
    <>
      <small className="text-ink-soft">{label}</small>
      <b>{value}</b>
      {note ? <small className="text-ink-faint">{note}</small> : null}
    </>
  );
  return (
    <Card className="adm-kpi min-w-0">
      {href ? (
        <Link href={href} className="v2-focus block rounded-t-sm text-ink no-underline">
          {body}
        </Link>
      ) : (
        body
      )}
    </Card>
  );
}

export function Kpis({ queue, cost }: { queue?: QueueHealth; cost?: AiCost }) {
  const today = cost?.today;
  const todayJobs = cost?.perDay[cost.perDay.length - 1]?.jobs ?? 0;
  const perJob = today ? costPerJob(today.costMicros, todayJobs) : null;
  return (
    <div className="adm-kpis" aria-label="Key figures" role="group">
      <Kpi label="Started today" value={today ? String(today.jobsStarted) : '–'} note="jobs" href="/admin/jobs" />
      <Kpi label="In queue" value={queue ? String(queue.queueDepth) : '–'} note={queue ? (queue.queueDepth ? `oldest ${formatDuration(queue.oldestDueSeconds)}` : 'nothing waiting') : undefined} href="/admin/jobs" />
      <Kpi label="Running now" value={queue ? String(queue.active) : '–'} note={queue ? `${queue.finishedLast24h} finished in 24 h` : undefined} />
      <Kpi label="Failed, 24 h" value={queue ? String(queue.failedLast24h) : '–'} note={queue ? `${queue.failedLast1h} in the last hour` : undefined} href="/admin/jobs" />
      <Kpi label="AI cost today" value={today ? formatMicros(today.costMicros) : '–'} note={perJob !== null ? `${formatMicros(perJob)} per job` : 'no jobs yet'} />
    </div>
  );
}

/** Everything since launch. */
function Totals() {
  const stats = useLoad(() => adminService.getSystemStats(), 'stats');
  const s = stats.data;
  return (
    <Panel title="Totals">
      {stats.error && !s ? <ErrorBox error={stats.error} what="totals" onRetry={stats.reload} /> : null}
      {stats.loading && !s ? <Loading what="totals" /> : null}
      {s ? (
        <div className="adm-kpis" aria-label="Totals" role="group">
          <Kpi label="Users" value={String(s.totalUsers)} href="/admin/users" />
          <Kpi label="Papers" value={String(s.totalPapers)} href="/admin/papers" />
          <Kpi label="Bundles" value={String(s.totalBundles)} href="/admin/bundles" />
          <Kpi label="Attempts" value={String(s.totalAttempts)} />
          <Kpi label="Revenue" value={`$${Number(s.totalRevenue ?? 0).toFixed(2)}`} />
        </div>
      ) : null}
    </Panel>
  );
}

export function DashboardScreen() {
  const queue = useLoad(() => adminOpsService.queueHealth(), 'queue');
  const cost = useLoad(() => adminOpsService.aiCost(), 'cost');
  const recent = useLoad(() => adminOpsService.listJobs({ page: 0, size: 5 }), 'recent');
  const [open, setOpen] = useState<string | null>(null);
  const reloadAll = () => {
    queue.reload();
    cost.reload();
    recent.reload();
  };
  const rows: OpsJobSummary[] = recent.data?.content ?? [];
  return (
    <>
      <PageHeader eyebrow="Overview" title="Dashboard">
        <Button variant="secondary" onClick={reloadAll}>
          Refresh
        </Button>
      </PageHeader>
      <AlertStrip queue={queue.data} cost={cost.data} />
      <Kpis queue={queue.data} cost={cost.data} />
      <div className="adm-two">
        <div className="flex min-w-0 flex-col gap-3">
          {queue.error && !queue.data ? <ErrorBox error={queue.error} what="queue health" onRetry={queue.reload} /> : null}
          {queue.loading && !queue.data ? <Loading what="queue health" /> : null}
          {queue.data ? <QueuePanel queue={queue.data} /> : null}
        </div>
        <div className="flex min-w-0 flex-col gap-3">
          {cost.error && !cost.data ? <ErrorBox error={cost.error} what="AI cost" onRetry={cost.reload} /> : null}
          {cost.loading && !cost.data ? <Loading what="AI cost" /> : null}
          {cost.data ? <CostPanel cost={cost.data} /> : null}
        </div>
      </div>
      <Panel title="Recent jobs" aside={<ButtonLink href="/admin/jobs" variant="secondary">All jobs</ButtonLink>}>
        {recent.error && !recent.data ? <ErrorBox error={recent.error} what="recent jobs" onRetry={recent.reload} /> : null}
        {recent.loading && !recent.data ? <Loading what="recent jobs" /> : null}
        {recent.data && rows.length === 0 ? <Empty title="No jobs yet" /> : null}
        {rows.length ? <DataTable caption="Recent jobs" columns={jobColumns((j) => setOpen(j.id), true)} rows={rows} rowKey={(j) => j.id} /> : null}
      </Panel>
      <Totals />
      <JobDrawer jobId={open} onClose={() => setOpen(null)} onChanged={reloadAll} />
    </>
  );
}
