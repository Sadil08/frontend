'use client';

/** Dashboard panels: alert strip, queue health, AI cost. Every status is word + shape + tone; charts have a table. */
import { useState } from 'react';
import Link from 'next/link';
import { Button, Callout, Chip } from '@/ui/v2';
import type { AiCost, QueueHealth } from '@/services/adminOpsService';
import { BUDGET_VIEW, budgetState, chartScale, costChartSummary, costPerJob, deriveAlerts, deriveSignals, formatDay, formatMicros, formatPercent, kindLabel, kindShares, levelView, signalWord } from './format';
import { DataTable, Panel, type Column } from './kit';

export function AlertStrip({ queue, cost }: { queue?: QueueHealth; cost?: AiCost }) {
  const alerts = deriveAlerts(queue, cost);
  if (!queue && !cost) return null;
  if (!alerts.length) {
    return (
      <Callout tone="positive" title="All clear">
        Queue, failure rate, AI service and daily budget are all within their limits.
      </Callout>
    );
  }
  return (
    <div className="flex flex-col gap-2" data-testid="alert-strip">
      {alerts.map((a) => (
        <Callout key={a.key} tone={a.level === 'bad' ? 'pen' : 'caution'} title={a.title}>
          {a.body}
        </Callout>
      ))}
    </div>
  );
}

export function QueuePanel({ queue }: { queue: QueueHealth }) {
  const signals = deriveSignals(queue);
  return (
    <Panel title="Queue health" aside={<span className="text-step--1 text-ink-soft">Updated {queue.generatedAt.slice(11, 16)}</span>}>
      <ul className="adm-list" aria-label="Queue signals">
        {signals.map((s) => {
          const v = levelView(s.level);
          return (
            <li key={s.key}>
              <div className="min-w-0">
                <p className="font-semibold">{s.label}</p>
                <p className="text-step--1 text-ink-soft">{s.detail}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="tabular-nums">{s.value}</span>
                <Chip tone={v.tone} icon={v.icon}>
                  <span data-status={signalWord(s)}>{signalWord(s)}</span>
                </Chip>
              </div>
            </li>
          );
        })}
      </ul>
      <h3 className="mb-2 mt-4 font-semibold">Jobs by kind</h3>
      <div className="flex flex-col gap-3">
        {Object.entries(queue.byKind).map(([kind, counts]) => {
          const shares = kindShares(counts);
          return (
            <div key={kind}>
              <p className="mb-1 flex flex-wrap justify-between gap-2">
                <span className="font-semibold">{kindLabel(kind)}</span>
                <span className="text-step--1 text-ink-soft">{shares.map((s) => `${s.count} ${s.label.toLowerCase()}`).join(', ')}</span>
              </p>
              <div className="adm-stack" aria-hidden="true">
                {shares.map((s) => (
                  <i key={s.key} className={`adm-seg-${s.key}`} style={{ width: `${s.pct}%` }} />
                ))}
              </div>
            </div>
          );
        })}
      </div>
      <p className="mt-3 text-step--1 text-ink-soft">Counts are all-time per state. Time per stage (p50, p95) and worker heartbeat are not recorded yet.</p>
    </Panel>
  );
}

export function CostPanel({ cost }: { cost: AiCost }) {
  const [asTable, setAsTable] = useState(false);
  const t = cost.today;
  const bs = budgetState(t);
  const bv = BUDGET_VIEW[bs];
  const scale = chartScale(cost.perDay, t.budgetMicros);
  const weekly = cost.perDay.slice(-7).reduce((a, d) => a + d.costMicros, 0);
  const monthly = cost.perDay.reduce((a, d) => a + d.costMicros, 0);
  const dayCols: Column<AiCost['perDay'][number]>[] = [
    { key: 'day', header: 'Day', cell: (d) => formatDay(d.day), primary: true },
    { key: 'cost', header: 'Cost', cell: (d) => formatMicros(d.costMicros), numeric: true },
    { key: 'jobs', header: 'Jobs', cell: (d) => d.jobs, numeric: true },
  ];
  const pct = Math.min(100, Math.round((t.fractionOfBudget ?? 0) * 100));
  return (
    <Panel
      title="AI cost"
      aside={
        <Button variant="secondary" aria-pressed={asTable} onClick={() => setAsTable((v) => !v)}>
          {asTable ? 'Show chart' : 'Show as table'}
        </Button>
      }
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p>
          <span className="font-serif text-step-2 font-semibold tabular-nums">{formatMicros(t.costMicros)}</span>
          <span className="text-ink-soft"> today{t.budgetMicros > 0 ? ` of ${formatMicros(t.budgetMicros)} budget` : ''}</span>
        </p>
        <Chip tone={bv.tone} icon={bv.icon}>
          <span data-status={bv.word}>{bv.word}</span>
        </Chip>
      </div>
      {t.budgetMicros > 0 ? (
        <div className="mb-3">
          <div className="adm-meter" role="meter" aria-label="Today's AI spend against the daily budget" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-valuetext={`${formatPercent(t.fractionOfBudget)} of the daily budget`} data-level={bs === 'over' ? 'bad' : bs === 'near' ? 'warn' : 'ok'}>
            <i style={{ width: `${pct}%` }} />
          </div>
          <p className="mt-1 text-step--1 text-ink-soft">{formatPercent(t.fractionOfBudget)} of the daily budget. {t.jobsStarted} jobs started today.</p>
        </div>
      ) : (
        <p className="mb-3 text-step--1 text-ink-soft">No daily budget is configured. {t.jobsStarted} jobs started today.</p>
      )}
      {asTable ? (
        <div className="adm-scroll-y" tabIndex={0} role="region" aria-label="Daily AI cost, last 30 days">
          <DataTable caption="Daily AI cost" columns={dayCols} rows={[...cost.perDay].reverse()} rowKey={(d) => d.day} />
        </div>
      ) : (
        <figure>
          <div className="adm-bars" role="img" aria-label={costChartSummary(cost)}>
            {cost.perDay.map((d, i) => (
              <i key={d.day} data-over={t.budgetMicros > 0 && d.costMicros > t.budgetMicros ? 'true' : undefined} style={{ height: `${Math.max(scale.heights[i], d.costMicros > 0 ? 2 : 0)}%` }} />
            ))}
            {scale.budgetPct !== null ? <span className="adm-budget-line" style={{ bottom: `${scale.budgetPct}%` }} /> : null}
          </div>
          <figcaption className="mt-1 flex flex-wrap justify-between gap-2 text-step--1 text-ink-soft">
            <span>{cost.perDay.length ? formatDay(cost.perDay[0].day) : ''}</span>
            {scale.budgetPct !== null ? <span>Dashed line: daily budget. Striped bars: over budget.</span> : null}
            <span>{cost.perDay.length ? formatDay(cost.perDay[cost.perDay.length - 1].day) : ''}</span>
          </figcaption>
        </figure>
      )}
      <dl className="mt-4 grid grid-cols-2 gap-3">
        <div>
          <dt className="text-step--1 text-ink-soft">Last 7 days</dt>
          <dd className="font-semibold tabular-nums">{formatMicros(weekly)}</dd>
        </div>
        <div>
          <dt className="text-step--1 text-ink-soft">Last 30 days</dt>
          <dd className="font-semibold tabular-nums">{formatMicros(monthly)}</dd>
        </div>
      </dl>
      <h3 className="mb-1 mt-4 font-semibold">By kind, 30 days</h3>
      <ul className="adm-list" aria-label="Cost by kind">
        {cost.perKind.map((k) => (
          <li key={k.kind}>
            <span>{kindLabel(k.kind)}</span>
            <span className="tabular-nums">
              {formatMicros(k.costMicros)} <span className="text-ink-soft">({k.jobs} jobs{costPerJob(k.costMicros, k.jobs) !== null ? `, ${formatMicros(costPerJob(k.costMicros, k.jobs))} each` : ''})</span>
            </span>
          </li>
        ))}
      </ul>
      <h3 className="mb-1 mt-4 font-semibold">By model, 30 days</h3>
      {cost.perModel?.length ? (
        <ul className="adm-list" aria-label="Cost by model">
          {cost.perModel.map((m) => (
            <li key={m.model}>
              <span className="adm-mono break-all">{m.model}</span>
              <span className="tabular-nums">
                {formatMicros(m.costMicros)} <span className="text-ink-soft">({m.calls} {m.calls === 1 ? 'call' : 'calls'})</span>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-ink-soft">No model calls recorded yet.</p>
      )}
      <h3 className="mb-1 mt-4 font-semibold">Top spenders, 30 days</h3>
      {cost.topUsers.length ? (
        <ol className="adm-list" aria-label="Top spenders">
          {cost.topUsers.slice(0, 5).map((u) => (
            <li key={u.userId}>
              <Link href={`/admin/jobs?user=${u.userId}`} className="v2-focus inline-flex min-h-[44px] items-center break-all text-accent underline">
                {u.email}
              </Link>
              <span className="tabular-nums">
                {formatMicros(u.costMicros)} <span className="text-ink-soft">({u.jobs} jobs)</span>
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-ink-soft">No spend yet.</p>
      )}
      <p className="mt-3 text-step--1 text-ink-soft">Costs are grouped by the day a job was created. Jobs deleted with their paper no longer count.</p>
    </Panel>
  );
}
