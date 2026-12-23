'use client';

/** Money: what AI use earned and cost over a period, by action, by day and by student. Red where the margin is under target. */
import { useEffect, useRef, useState } from 'react';
import { Button, Callout } from '@/ui/v2';
import { adminMoneyService, type FixedCost, type MoneyAction, type MoneyDay, type MoneyStudent } from '@/services/adminMoneyService';
import { downloadCsv } from './csv';
import { formatMicros } from './format';
import { DataTable, ErrorBox, Input, Loading, PageHeader, Panel, SelectField, useLoad } from './kit';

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

/** Dollars typed by the owner ("12.50") to millionths of a dollar; null when it is not a plain amount. */
export function parseDollars(text: string): number | null {
  const t = text.trim().replace(/^\$/, '');
  if (!/^\d{1,9}(\.\d{1,2})?$/.test(t)) return null;
  return Math.round(Number(t) * 1_000_000);
}

interface Row {
  key: number;
  name: string;
  dollars: string;
  note: string;
}

let rowKey = 0;
const toRow = (c: FixedCost): Row => ({ key: ++rowKey, name: c.name, dollars: (c.monthlyMicros / 1_000_000).toFixed(2), note: c.note ?? '' });

/** The costs that do not depend on use: servers, mail, the payment plan, marketing. The list is saved as a whole. */
export function FixedCostsForm({ initial, onSaved }: { initial: FixedCost[]; onSaved: () => void }) {
  const [rows, setRows] = useState<Row[]>(() => initial.map(toRow));
  const [problem, setProblem] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    setRows(initial.map(toRow));
  }, [initial]);

  const edit = (key: number, patch: Partial<Row>) => {
    setSaved(false);
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  };
  const save = async () => {
    const items: FixedCost[] = [];
    for (const r of rows) {
      const micros = parseDollars(r.dollars);
      if (!r.name.trim()) return setProblem('Every cost needs a name');
      if (micros === null) return setProblem(`"${r.name}": enter the monthly amount in dollars, like 12.50`);
      items.push({ name: r.name.trim(), monthlyMicros: micros, note: r.note.trim() || null });
    }
    setProblem(undefined);
    setBusy(true);
    try {
      await adminMoneyService.saveFixedCosts(items);
      setSaved(true);
      onSaved();
    } catch (e) {
      setProblem(e instanceof Error ? e.message : 'Could not save. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      {rows.length === 0 && <p className="m-0 text-ink-soft">No fixed costs yet. Add the servers, the PayHere plan and marketing so profit is real.</p>}
      {rows.map((r) => (
        <div key={r.key} className="grid gap-2 sm:grid-cols-[2fr_1fr_2fr_auto] sm:items-end">
          <Input label="Cost" value={r.name} maxLength={80} onChange={(e) => edit(r.key, { name: e.target.value })} />
          <Input label="Per month (USD)" inputMode="decimal" value={r.dollars} onChange={(e) => edit(r.key, { dollars: e.target.value })} />
          <Input label="Note" value={r.note} maxLength={200} onChange={(e) => edit(r.key, { note: e.target.value })} />
          <Button variant="secondary" aria-label={`Remove ${r.name || 'this cost'}`} onClick={() => { setSaved(false); setRows((rs) => rs.filter((x) => x.key !== r.key)); }}>
            Remove
          </Button>
        </div>
      ))}
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="secondary" onClick={() => { setSaved(false); setRows((rs) => [...rs, { key: ++rowKey, name: '', dollars: '', note: '' }]); }}>
          Add a cost
        </Button>
        <Button onClick={save} disabled={busy}>
          {busy ? 'Saving…' : 'Save fixed costs'}
        </Button>
        {saved && <span role="status" className="text-sm text-positive">Saved</span>}
      </div>
      {problem && (
        <p role="alert" className="m-0 text-step--1 text-negative">
          {problem}
        </p>
      )}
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
            <Tile label="Profit on AI" value={formatMicros(data.totals.profitMicros)} sub={`margin ${pct(data.totals.marginPercent)} · target ${Math.round(data.targetMarginPercent)}%`} />
          </section>
          <section aria-label="After fixed costs" className="grid gap-3 sm:grid-cols-3">
            <Tile label="Fixed costs this period" value={formatMicros(data.fixedForPeriodMicros)} sub={`${formatMicros(data.fixedMonthlyMicros)} a month`} />
            <Tile label="Profit after fixed costs" value={formatMicros(data.profitAfterFixedMicros)} sub={data.profitAfterFixedMicros < 0 ? 'losing money in this period' : 'in the black'} />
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
          <Panel title="Fixed monthly costs">
            <FixedCostsForm initial={data.fixedCosts} onSaved={reload} />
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
