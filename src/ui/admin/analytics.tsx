'use client';

/** Platform analytics: headline figures, then users, revenue, countries and extractions, one tab at a time. */
import { useState, type FormEvent, type ReactNode } from 'react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Button, Card, Input, SegmentedControl, useToast } from '@/ui/v2';
import analyticsService from '@/services/analyticsService';
import type { GeographicalStats, UserAnalytics } from '@/types/analytics';
import type { Page } from '@/types';
import { downloadCsv } from './csv';
import { DataTable, Empty, ErrorBox, Loading, PageHeader, Pager, Panel, SelectField, useLoad, type Column, type Loaded } from './kit';

type Tab = 'users' | 'revenue' | 'geography' | 'extractions';
interface Range {
  startDate: string;
  endDate: string;
}

const money = (v: number) => `$${Number(v ?? 0).toFixed(2)}`;
const day = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const lastDays = (n: number, now = new Date()): Range => ({ startDate: day(new Date(now.getFullYear(), now.getMonth(), now.getDate() - n)), endDate: day(now) });
const shortDate = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { month: 'short', day: '2-digit' });
const sum = <T,>(rows: T[], of: (r: T) => number) => rows.reduce((s, r) => s + (of(r) || 0), 0);

function Stat({ label, value, note }: { label: string; value: ReactNode; note?: string }) {
  return (
    <Card className="adm-kpi min-w-0">
      <small className="text-ink-soft">{label}</small>
      <b>{value}</b>
      {note ? <small className="text-ink-faint">{note}</small> : null}
    </Card>
  );
}
const Stats = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="adm-kpis" role="group" aria-label={label}>
    {children}
  </div>
);

/** One series over time. The same figures are available as a table underneath. */
function Trend({ title, data, format = String }: { title: string; data: { date: string; value: number }[]; format?: (v: number) => string }) {
  return (
    <Panel title={title}>
      {data.length === 0 ? (
        <Empty title="Nothing in this range" />
      ) : (
        <>
          <div aria-hidden="true">
            <ResponsiveContainer width="100%" height={240}>
              <LineChart data={data} margin={{ top: 5, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="rgb(var(--c-line))" />
                <XAxis dataKey="date" stroke="rgb(var(--c-ink-soft))" fontSize={12} minTickGap={24} />
                <YAxis stroke="rgb(var(--c-ink-soft))" fontSize={12} tickFormatter={(v) => format(Number(v))} width={56} />
                <Tooltip formatter={(v) => [format(Number(v)), title]} contentStyle={{ background: 'rgb(var(--c-surface-raised))', border: '1px solid rgb(var(--c-line-strong))' }} />
                <Line type="monotone" dataKey="value" stroke="rgb(var(--c-accent))" strokeWidth={2} dot={data.length > 45 ? false : { r: 3 }} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <details className="mt-2">
            <summary className="v2-focus cursor-pointer text-step--1">Show as a table</summary>
            <DataTable
              caption={title}
              columns={[
                { key: 'date', header: 'Date', primary: true, cell: (r) => r.date },
                { key: 'value', header: title, numeric: true, cell: (r) => format(r.value) },
              ]}
              rows={data}
              rowKey={(r) => r.date}
            />
          </details>
        </>
      )}
    </Panel>
  );
}

/** Ranked horizontal bars with the value written beside each one. */
export function Bars({ title, rows, format = String }: { title: string; rows: { name: string; value: number }[]; format?: (v: number) => string }) {
  const max = Math.max(0, ...rows.map((r) => r.value));
  return (
    <Panel title={title}>
      {rows.length === 0 || max === 0 ? (
        <Empty title="Nothing to show yet" />
      ) : (
        <ul className="flex flex-col gap-2" aria-label={title}>
          {rows.map((r) => (
            <li key={r.name} className="grid grid-cols-[minmax(6rem,12rem)_1fr_auto] items-center gap-2">
              <span className="truncate text-step--1" title={r.name}>
                {r.name}
              </span>
              <span aria-hidden="true" className="h-3">
                <span className="block h-full rounded-r bg-accent" style={{ width: `${(r.value / max) * 100}%` }} />
              </span>
              <span className="text-step--1 tabular-nums">{format(r.value)}</span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function State({ load, what }: { load: Loaded<unknown>; what: string }) {
  if (load.data !== undefined) return null;
  if (load.error) return <ErrorBox error={load.error} what={what} onRetry={load.reload} />;
  return <Loading what={what} />;
}

/* ---- users --------------------------------------------------------------------------------------------------- */

const USER_SORTS = {
  none: 'As listed',
  username: 'Username',
  totalSpent: 'Total spent',
  totalBundlesPurchased: 'Bundles',
  totalExtractions: 'Extractions',
  totalPaperAttempts: 'Attempts',
  averageScore: 'Average score',
} as const;

function Users({ range }: { range: Range }) {
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(20);
  const [draft, setDraft] = useState('');
  const [search, setSearch] = useState('');
  const [country, setCountry] = useState('');
  const [sort, setSort] = useState<keyof typeof USER_SORTS>('none');
  const users = useLoad(() => analyticsService.getUserAnalytics({ page, size, searchTerm: search || undefined }) as Promise<Page<UserAnalytics>>, JSON.stringify([page, size, search]));
  const activity = useLoad(() => analyticsService.getDailyUserActivity(range.startDate, range.endDate), JSON.stringify(range));

  const rows = users.data?.content ?? [];
  const total = users.data?.totalElements ?? 0;
  const countries = [...new Set(rows.map((u) => u.country).filter((c): c is string => !!c))].sort();
  const shown = rows.filter((u) => !country || u.country === country);
  if (sort !== 'none') {
    shown.sort((a, b) => (sort === 'username' ? a.username.localeCompare(b.username) : Number(b[sort] ?? 0) - Number(a[sort] ?? 0)));
  }
  const segments = [
    { name: 'Nothing spent', value: rows.filter((u) => u.totalSpent === 0).length },
    { name: '$0 to $50', value: rows.filter((u) => u.totalSpent > 0 && u.totalSpent <= 50).length },
    { name: '$50 to $200', value: rows.filter((u) => u.totalSpent > 50 && u.totalSpent <= 200).length },
    { name: 'Over $200', value: rows.filter((u) => u.totalSpent > 200).length },
  ];
  const byCountry = countries
    .map((name) => ({ name, value: rows.filter((u) => u.country === name).length }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 10);
  const series = (of: 'newRegistrations' | 'activeUsers') => (activity.data ?? []).map((d) => ({ date: shortDate(d.date), value: d[of] }));
  const columns: Column<UserAnalytics>[] = [
    { key: 'username', header: 'Username', primary: true, cell: (u) => <span className="font-semibold">{u.username}</span> },
    { key: 'email', header: 'Email', wide: true, cell: (u) => u.email },
    { key: 'country', header: 'Country', cell: (u) => u.country ?? '—' },
    { key: 'spent', header: 'Total spent', numeric: true, cell: (u) => money(u.totalSpent) },
    { key: 'bundles', header: 'Bundles', numeric: true, cell: (u) => u.totalBundlesPurchased },
    { key: 'extractions', header: 'Extractions', numeric: true, cell: (u) => u.totalExtractions },
    { key: 'attempts', header: 'Attempts', numeric: true, cell: (u) => u.totalPaperAttempts },
    { key: 'score', header: 'Average score', numeric: true, cell: (u) => (u.averageScore != null ? u.averageScore.toFixed(1) : '—') },
  ];

  return (
    <>
      <State load={users} what="users" />
      {users.data ? (
        <Stats label="User figures">
          <Stat label="Users" value={total} />
          <Stat label="Have signed in" value={rows.filter((u) => u.lastLoginTime).length} note="on this page" />
          <Stat label="New in the range" value={sum(activity.data ?? [], (d) => d.newRegistrations)} />
          <Stat label="Average spend" value={money(rows.length ? sum(rows, (u) => u.totalSpent) / rows.length : 0)} note="on this page" />
        </Stats>
      ) : null}
      <State load={activity} what="activity" />
      {activity.data ? (
        <div className="adm-two">
          <Trend title="New registrations" data={series('newRegistrations')} />
          <Trend title="Active users" data={series('activeUsers')} />
        </div>
      ) : null}
      {users.data ? (
        <>
          <div className="adm-two">
            <Bars title="Spending, users on this page" rows={segments} />
            <Bars title="Countries, users on this page" rows={byCountry} />
          </div>
          <Panel
            title="All users"
            aside={
              <Button variant="secondary" disabled={!shown.length} onClick={() => downloadCsv('users', shown.map((u) => ({ ...u })))}>
                Export this page
              </Button>
            }
          >
            <form
              className="mb-3 flex flex-wrap items-end gap-3"
              role="search"
              aria-label="Find users"
              onSubmit={(e: FormEvent) => {
                e.preventDefault();
                setPage(0);
                setSearch(draft.trim());
              }}
            >
              <Input label="Username or email" type="search" autoComplete="off" value={draft} onChange={(e) => setDraft(e.target.value)} />
              <Button type="submit">Search</Button>
              <SelectField label="Country" value={country} onChange={(e) => setCountry(e.target.value)} options={[{ value: '', label: 'All countries' }, ...countries.map((c) => ({ value: c, label: c }))]} />
              <SelectField label="Sort this page by" value={sort} onChange={(e) => setSort(e.target.value as keyof typeof USER_SORTS)} options={Object.entries(USER_SORTS).map(([value, label]) => ({ value, label }))} />
              <SelectField
                label="Per page"
                value={String(size)}
                onChange={(e) => {
                  setPage(0);
                  setSize(Number(e.target.value));
                }}
                options={[10, 20, 50, 100].map((n) => ({ value: String(n), label: String(n) }))}
              />
            </form>
            {shown.length ? <DataTable caption="Users" columns={columns} rows={shown} rowKey={(u) => u.userId} /> : <Empty title="No users found" />}
            <Pager page={page} totalPages={Math.ceil(total / size)} totalElements={total} onPage={setPage} noun="users" />
          </Panel>
        </>
      ) : null}
    </>
  );
}

/* ---- revenue ------------------------------------------------------------------------------------------------- */

function Revenue({ range }: { range: Range }) {
  const load = useLoad(async () => {
    const [daily, bundles, geo] = await Promise.all([analyticsService.getDailyRevenue(range.startDate, range.endDate), analyticsService.getBundlePerformance(), analyticsService.getGeographicalStats()]);
    return { daily, bundles, geo };
  }, JSON.stringify(range));
  const d = load.data;
  if (!d) return <State load={load} what="revenue" />;
  const revenue = sum(d.daily, (x) => x.revenue);
  const transactions = sum(d.daily, (x) => x.transactions);
  const mid = Math.floor(d.daily.length / 2);
  const first = sum(d.daily.slice(0, mid), (x) => x.revenue);
  const growth = first > 0 ? ((sum(d.daily.slice(mid), (x) => x.revenue) - first) / first) * 100 : 0;
  return (
    <>
      <Stats label="Revenue figures">
        <Stat label="Revenue in the range" value={money(revenue)} />
        <Stat label="Transactions" value={transactions} />
        <Stat label="Average transaction" value={money(transactions ? revenue / transactions : 0)} />
        <Stat label="Growth" value={`${growth > 0 ? '+' : ''}${growth.toFixed(1)}%`} note="second half against first" />
      </Stats>
      <Trend title="Daily revenue" data={d.daily.map((x) => ({ date: shortDate(x.date), value: x.revenue }))} format={money} />
      <div className="adm-two">
        <Bars title="Top 10 bundles by revenue" rows={[...d.bundles].sort((a, b) => b.totalRevenue - a.totalRevenue).slice(0, 10).map((b) => ({ name: b.bundleName, value: b.totalRevenue }))} format={money} />
        <Bars title="Top 10 countries by revenue" rows={[...d.geo].sort((a, b) => b.revenue - a.revenue).slice(0, 10).map((g) => ({ name: g.country, value: g.revenue }))} format={money} />
      </div>
      <Trend title="Daily transactions" data={d.daily.map((x) => ({ date: shortDate(x.date), value: x.transactions }))} />
    </>
  );
}

/* ---- geography ----------------------------------------------------------------------------------------------- */

const perUser = (g: GeographicalStats) => (g.userCount > 0 ? g.revenue / g.userCount : 0);
const GEO_SORTS: Record<string, { label: string; compare: (a: GeographicalStats, b: GeographicalStats) => number }> = {
  users: { label: 'Total users', compare: (a, b) => b.userCount - a.userCount },
  country: { label: 'Country', compare: (a, b) => a.country.localeCompare(b.country) },
  active: { label: 'Active users', compare: (a, b) => b.activeUsers - a.activeUsers },
  revenue: { label: 'Revenue', compare: (a, b) => b.revenue - a.revenue },
  per: { label: 'Revenue per user', compare: (a, b) => perUser(b) - perUser(a) },
  extractions: { label: 'Extractions', compare: (a, b) => b.totalExtractions - a.totalExtractions },
};

function Geography() {
  const load = useLoad(() => analyticsService.getGeographicalStats(), 'geo');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('users');
  const d = load.data;
  if (!d) return <State load={load} what="countries" />;
  const top = (key: 'userCount' | 'revenue') => (d.length ? d.reduce((a, b) => (b[key] > a[key] ? b : a)).country : '—');
  const rows = d.filter((g) => g.country.toLowerCase().includes(search.trim().toLowerCase())).sort(GEO_SORTS[sort].compare);
  const columns: Column<GeographicalStats>[] = [
    { key: 'country', header: 'Country', primary: true, cell: (g) => <span className="font-semibold">{g.country}</span> },
    { key: 'users', header: 'Total users', numeric: true, cell: (g) => g.userCount },
    { key: 'active', header: 'Active users', numeric: true, cell: (g) => g.activeUsers },
    { key: 'revenue', header: 'Revenue', numeric: true, cell: (g) => money(g.revenue) },
    { key: 'per', header: 'Revenue per user', numeric: true, cell: (g) => money(perUser(g)) },
    { key: 'extractions', header: 'Extractions', numeric: true, cell: (g) => g.totalExtractions },
  ];
  return (
    <>
      <Stats label="Country figures">
        <Stat label="Countries" value={d.length} />
        <Stat label="Most users" value={top('userCount')} />
        <Stat label="Most revenue" value={top('revenue')} />
        <Stat label="Revenue, all countries" value={money(sum(d, (g) => g.revenue))} />
      </Stats>
      <div className="adm-two">
        <Bars title="Top 10 countries by users" rows={[...d].sort(GEO_SORTS.users.compare).slice(0, 10).map((g) => ({ name: g.country, value: g.userCount }))} />
        <Bars title="Top 10 countries by active users" rows={[...d].sort(GEO_SORTS.active.compare).slice(0, 10).map((g) => ({ name: g.country, value: g.activeUsers }))} />
      </div>
      <Panel
        title="All countries"
        aside={
          <Button variant="secondary" disabled={!rows.length} onClick={() => downloadCsv('geographical_stats', rows.map((g) => ({ ...g })))}>
            Export table
          </Button>
        }
      >
        <div className="mb-3 flex flex-wrap items-end gap-3">
          <Input label="Search country" type="search" autoComplete="off" value={search} onChange={(e) => setSearch(e.target.value)} />
          <SelectField label="Sort by" value={sort} onChange={(e) => setSort(e.target.value)} options={Object.entries(GEO_SORTS).map(([value, s]) => ({ value, label: s.label }))} />
        </div>
        {rows.length ? <DataTable caption="Countries" columns={columns} rows={rows} rowKey={(g) => g.country} /> : <Empty title="No countries found" />}
      </Panel>
    </>
  );
}

/* ---- extractions --------------------------------------------------------------------------------------------- */

/** A rough rate used for the estimate below; the real AI cost is on the dashboard. */
const COST_PER_EXTRACTION = 0.002;

function Extractions() {
  const load = useLoad(() => analyticsService.getExtractionStats(), 'extractions');
  const d = load.data;
  if (!d) return <State load={load} what="extractions" />;
  const users = d.uniqueUsersWithExtractions;
  const cost = d.totalExtractions * COST_PER_EXTRACTION;
  return (
    <>
      <Stats label="Extraction figures">
        <Stat label="Total extractions" value={d.totalExtractions} />
        <Stat label="Today" value={d.extractionsToday} />
        <Stat label="Users who extracted" value={users} />
        <Stat label="Hit the limit" value={d.usersHitLimit} />
        <Stat label="Estimated cost" value={money(cost)} note={`assumes $${COST_PER_EXTRACTION} each`} />
        <Stat label="Extractions per user" value={users ? (d.totalExtractions / users).toFixed(1) : '0'} />
        <Stat label="Estimated cost per user" value={`$${(users ? cost / users : 0).toFixed(3)}`} />
      </Stats>
      <div className="adm-two">
        <Bars
          title="Top 20 users by extractions"
          rows={Object.entries(d.extractionsByUser || {})
            .map(([id, count]) => ({ name: `User ${id}`, value: Number(count) }))
            .sort((a, b) => b.value - a.value)
            .slice(0, 20)}
        />
        <Bars
          title="Limit use"
          rows={[
            { name: 'Under the limit', value: Math.max(0, users - d.usersHitLimit) },
            { name: 'Hit the limit', value: d.usersHitLimit },
          ]}
        />
      </div>
    </>
  );
}

/* ---- screen -------------------------------------------------------------------------------------------------- */

async function rowsFor(tab: Tab, range: Range): Promise<Record<string, unknown>[]> {
  switch (tab) {
    case 'users':
      return ((await analyticsService.getUserAnalytics({ page: 0, size: 1000 })) as Page<UserAnalytics>).content.map((u) => ({ ...u }));
    case 'revenue':
      return (await analyticsService.getDailyRevenue(range.startDate, range.endDate)).map((r) => ({ ...r }));
    case 'geography':
      return (await analyticsService.getGeographicalStats()).map((g) => ({ ...g }));
    case 'extractions': {
      const s = await analyticsService.getExtractionStats();
      return [{ ...s, extractionsByUser: JSON.stringify(s.extractionsByUser) }];
    }
  }
}

export function AnalyticsScreen() {
  const [tab, setTab] = useState<Tab>('users');
  const [range, setRange] = useState<Range>(() => lastDays(30));
  const [from, setFrom] = useState(range.startDate);
  const [to, setTo] = useState(range.endDate);
  const [tick, setTick] = useState(0);
  const [exporting, setExporting] = useState(false);
  const overview = useLoad(() => analyticsService.getOverview(), `overview-${tick}`);
  const toast = useToast();
  const o = overview.data;

  const pick = (next: Range) => {
    setRange(next);
    setFrom(next.startDate);
    setTo(next.endDate);
  };
  const apply = (e: FormEvent) => {
    e.preventDefault();
    if (from && to && from <= to) setRange({ startDate: from, endDate: to });
  };
  const exportReport = async () => {
    setExporting(true);
    try {
      const rows = await rowsFor(tab, range);
      if (!rows.length) toast.push({ tone: 'info', title: 'No data to export' });
      else downloadCsv(`analytics_${tab}`, rows);
    } catch {
      toast.push({ tone: 'pen', title: 'Could not export the data' });
    } finally {
      setExporting(false);
    }
  };

  return (
    <>
      <PageHeader eyebrow="Overview" title="Analytics">
        <Button variant="secondary" onClick={() => setTick((t) => t + 1)}>
          Refresh
        </Button>
        <Button variant="secondary" loading={exporting} loadingLabel="Exporting" onClick={() => void exportReport()}>
          Export report
        </Button>
      </PageHeader>
      {overview.error && !o ? <ErrorBox error={overview.error} what="analytics" onRetry={overview.reload} /> : null}
      {overview.loading && !o ? <Loading what="analytics" /> : null}
      {o ? (
        <Stats label="Key figures">
          <Stat label="Total users" value={o.totalUsers} />
          <Stat label="Total revenue" value={money(o.totalRevenue)} />
          <Stat label="Active today" value={o.activeUsersToday} note={o.totalUsers ? `${((o.activeUsersToday / o.totalUsers) * 100).toFixed(1)}% of users` : undefined} />
          <Stat label="Countries" value={o.totalCountries} />
        </Stats>
      ) : null}
      <form onSubmit={apply} className="flex flex-wrap items-end gap-3" aria-label="Date range">
        {[7, 30, 90].map((n) => (
          <Button key={n} type="button" variant={range.startDate === lastDays(n).startDate && range.endDate === lastDays(n).endDate ? 'primary' : 'secondary'} onClick={() => pick(lastDays(n))}>
            Last {n} days
          </Button>
        ))}
        <Input label="From" type="date" max={to} value={from} onChange={(e) => setFrom(e.target.value)} />
        <Input label="To" type="date" min={from} value={to} onChange={(e) => setTo(e.target.value)} />
        <Button type="submit" variant="secondary">
          Apply dates
        </Button>
      </form>
      <SegmentedControl
        label="Analytics section"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'users', label: 'Users' },
          { value: 'revenue', label: 'Revenue' },
          { value: 'geography', label: 'Countries' },
          { value: 'extractions', label: 'Extractions' },
        ]}
      />
      <div key={tick} className="flex flex-col gap-4">
        {tab === 'users' ? <Users range={range} /> : tab === 'revenue' ? <Revenue range={range} /> : tab === 'geography' ? <Geography /> : <Extractions />}
      </div>
    </>
  );
}
