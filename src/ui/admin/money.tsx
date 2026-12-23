'use client';

/** Money: what AI use earned and cost over a period, by action, by day and by student. Red where the margin is under target. */
import { useState } from 'react';
import { Button, Callout } from '@/ui/v2';
import { adminMoneyService, type MoneyAction, type MoneyDay, type MoneyStudent } from '@/services/adminMoneyService';
import { downloadCsv } from './csv';
import { formatMicros } from './format';
import { DataTable, ErrorBox, Loading, PageHeader, Panel, SelectField, useLoad } from './kit';

export const pct = (v: number | null): string => (v === null ? 'no AI use' : `${Math.round(v)}%`);

/** A margin under the target is flagged with words as well as colour. */
export function Margin({ value, target }: { value: number | null; target: number }) {
  if (value === null) return <span className="text-ink-soft">no AI use</span>;
  const low = value < target;
  return (
    <span className={low ? 'text-negative font-semibold' : undefined} data-low={low ? 'true' : undefined}>
      {pct(value)}
      {low ? ' (below target)' : ''}
    </span>
  );
}

function Tile({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-lg border border-line bg-surface p-4">
      <p className="m-0 text-sm text-ink-soft">{label}</p>
      <p className="m-0 text-2xl font-semibold tabular-nums">{value}</p>
      {sub && <p className="m-0 text-xs text-ink-soft">{sub}</p>}
    </div>
  );
}

export function MoneyScreen() {
  const [days, setDays] = useState(30);
  const { data, error, loading, reload } = useLoad(() => adminMoneyService.report(days), `money-${days}`);

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Money" title="AI profit">
        <SelectField
          label="Period"
          value={String(days)}
          onChange={(e) => setDays(Number(e.target.value))}
          options={[
            { value: '7', label: 'Last 7 days' },
            { value: '30', label: 'Last 30 days' },
            { value: '90', label: 'Last 90 days' },
          ]}
        />
      </PageHeader>
      {error && !data && <ErrorBox error={error} onRetry={reload} what="the money report" />}
      {loading && !data && <Loading what="the money report" />}
      {data && (
        <>
          <section aria-label="Totals" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Tile label="Credits spent" value={data.totals.creditsSpent.toLocaleString('en-US')} sub={`worth ${formatMicros(data.creditValueMicros)} each`} />
            <Tile label="Revenue from AI" value={formatMicros(data.totals.revenueMicros)} sub={`fees ${formatMicros(data.totals.feesMicros)}`} />
            <Tile label="AI cost" value={formatMicros(data.totals.aiCostMicros)} />
            <Tile label="Profit" value={formatMicros(data.totals.profitMicros)} sub={`margin ${pct(data.totals.marginPercent)} · target ${Math.round(data.targetMarginPercent)}%`} />
          </section>
          {data.totals.marginPercent !== null && data.totals.marginPercent < data.targetMarginPercent && (
            <Callout tone="caution" title="Margin is below target">
              AI cost is too close to what students pay. Check the prices on the credits and prices screen.
            </Callout>
          )}
          <Panel title="By action">
            <DataTable<MoneyAction>
              caption="Money by action"
              rowKey={(r) => r.name}
              columns={[
                { key: 'name', header: 'Action', primary: true, cell: (r) => r.name },
                { key: 'uses', header: 'Uses', numeric: true, cell: (r) => r.uses.toLocaleString('en-US') },
                { key: 'credits', header: 'Credits', numeric: true, cell: (r) => r.creditsCharged.toLocaleString('en-US') },
                { key: 'rev', header: 'Revenue', numeric: true, cell: (r) => formatMicros(r.revenueMicros) },
                { key: 'cost', header: 'AI cost', numeric: true, cell: (r) => formatMicros(r.costMicros) },
                { key: 'profit', header: 'Profit', numeric: true, cell: (r) => formatMicros(r.profitMicros) },
                { key: 'margin', header: 'Margin', numeric: true, cell: (r) => <Margin value={r.marginPercent} target={data.targetMarginPercent} /> },
              ]}
              rows={data.actions}
            />
          </Panel>
          <Panel
            title="By day"
            aside={
              <Button variant="secondary" onClick={() => downloadCsv('money-by-day', data.byDay.map((d) => ({ day: d.day, revenue_micros: d.revenueMicros, cost_micros: d.costMicros, profit_micros: d.profitMicros })))}>
                Download CSV
              </Button>
            }
          >
            {data.byDay.length === 0 ? (
              <p className="m-0 text-ink-soft">No AI use in this period.</p>
            ) : (
              <DataTable<MoneyDay>
                caption="Money by day"
                rowKey={(r) => r.day}
                columns={[
                  { key: 'day', header: 'Day', primary: true, cell: (r) => r.day },
                  { key: 'rev', header: 'Revenue', numeric: true, cell: (r) => formatMicros(r.revenueMicros) },
                  { key: 'cost', header: 'AI cost', numeric: true, cell: (r) => formatMicros(r.costMicros) },
                  { key: 'profit', header: 'Profit', numeric: true, cell: (r) => formatMicros(r.profitMicros) },
                ]}
                rows={data.byDay}
              />
            )}
          </Panel>
          <Panel title="Students costing the most">
            {data.topStudents.length === 0 ? (
              <p className="m-0 text-ink-soft">No AI use in this period.</p>
            ) : (
              <DataTable<MoneyStudent>
                caption="Top students by AI cost"
                rowKey={(r) => r.userId}
                columns={[
                  { key: 'id', header: 'Student id', primary: true, cell: (r) => `#${r.userId}` },
                  { key: 'credits', header: 'Credits spent', numeric: true, cell: (r) => r.creditsSpent.toLocaleString('en-US') },
                  { key: 'cost', header: 'AI cost', numeric: true, cell: (r) => formatMicros(r.costMicros) },
                ]}
                rows={data.topStudents}
              />
            )}
          </Panel>
          <Panel title="Credit sales (cash)">
            {data.sales.length === 0 ? (
              <p className="m-0 text-ink-soft">No paid credit packs in this period.</p>
            ) : (
              <ul className="m-0 list-none space-y-1 p-0" aria-label="Credit sales">
                {data.sales.map((s) => (
                  <li key={s.currency}>
                    <strong className="tabular-nums">{s.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })} {s.currency}</strong> from {s.orders} {s.orders === 1 ? 'order' : 'orders'}
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <Panel title="Read this first">
            <ul className="m-0 space-y-1 pl-5 text-sm text-ink-soft">
              {data.notes.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          </Panel>
        </>
      )}
    </div>
  );
}
