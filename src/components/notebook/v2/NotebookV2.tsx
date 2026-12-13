'use client';

import { useCallback, useMemo, useRef, useState } from 'react';
import { Button, ButtonLink, Callout, Card, Circle, Icon, SegmentedControl, Sheet, useToast, MarginNote } from '@/ui/v2';
import { mistakeService } from '@/services/mistakeService';
import type { Mistake, MistakeTag } from '@/types/marking';
import MathText from '@/components/workspace/MathText';
import { useLoad } from '@/components/mypapers/useLoad';
import StudentFrame from '@/components/v2student/StudentFrame';
import MistakeCard from './MistakeCard';
import {
  applyFilters,
  emptyKind,
  marksLost,
  NO_FILTERS,
  readFixed,
  recoveredSummary,
  TAG_LABEL,
  TAG_ORDER,
  topicFilters,
  writeFixed,
  type Filters,
  type StatusFilter,
} from './notebookModel';

function FilterChip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`v2-focus v2-state inline-flex min-h-[44px] items-center gap-1 whitespace-nowrap rounded-t-pill border px-4 text-step-0 font-semibold ${on ? 'border-accent bg-accent text-accent-on' : 'border-line-strong bg-surface-raised text-ink hover:bg-surface-sunken'}`}
    >
      {on ? <Icon name="tick" size={16} strokeWidth={3} /> : null}
      {children}
    </button>
  );
}

/** How many marks the student has won back, as a number and a bar that fills (never a score, never XP). */
export function RecoveredMeter({ lost, recovered, percent }: { lost: number; recovered: number; percent: number }) {
  const r = Math.round(recovered * 100) / 100;
  const l = Math.round(lost * 100) / 100;
  return (
    <div>
      <p className="font-serif text-step-2 font-bold tabular-nums">
        {r} <span className="text-ink-soft">of {l}</span> marks recovered
      </p>
      <div role="meter" aria-label="Marks recovered" aria-valuemin={0} aria-valuemax={l} aria-valuenow={r} aria-valuetext={`${r} of ${l} marks recovered`} className="v2s-meter mt-2" data-testid="recovered-meter">
        <span style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

export default function NotebookV2() {
  const list = useLoad<Mistake[]>(() => mistakeService.list(), []);
  return (
    <StudentFrame current="notebook">
      <NotebookBody list={list.data} loading={list.loading} error={list.error} reload={list.reload} setData={list.setData} />
    </StudentFrame>
  );
}

export function NotebookBody({
  list,
  loading,
  error,
  reload,
  setData,
}: {
  list: Mistake[] | null;
  loading: boolean;
  error: string | null;
  reload: () => void;
  setData: (d: Mistake[] | null) => void;
}) {
  const toast = useToast();
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [fixed, setFixed] = useState<Set<string>>(() => readFixed(typeof window === 'undefined' ? undefined : window.localStorage));
  const [retrying, setRetrying] = useState<Mistake | null>(null);
  const [attempt, setAttempt] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  const all = useMemo(() => list ?? [], [list]);
  const shown = useMemo(() => applyFilters(all, filters, fixed), [all, filters, fixed]);
  const topics = useMemo(() => topicFilters(all), [all]);
  const summary = useMemo(() => recoveredSummary(all, fixed), [all, fixed]);
  const empty = list ? emptyKind(all, shown, filters, fixed) : null;

  const persist = useCallback((next: Set<string>) => {
    setFixed(next);
    try {
      writeFixed(window.localStorage, next);
    } catch {
      /* ignore */
    }
  }, []);

  function markFixed(m: Mistake) {
    persist(new Set(fixed).add(m.id));
    setRetrying(null);
    setAttempt('');
    const n = marksLost(m);
    toast.push({ title: `Question ${m.label} fixed`, body: `${n} ${n === 1 ? 'mark' : 'marks'} recovered`, tone: 'positive' });
  }
  function unfix(m: Mistake) {
    const next = new Set(fixed);
    next.delete(m.id);
    persist(next);
  }
  async function remove(m: Mistake) {
    setDeleteError(null);
    try {
      await mistakeService.remove(m.id);
      setData(all.filter((x) => x.id !== m.id));
      const next = new Set(fixed);
      if (next.delete(m.id)) persist(next);
      heading.current?.focus(); // the Delete button just disappeared: keep keyboard focus on the page
    } catch (e) {
      setDeleteError((e as Error).message);
    }
  }

  const statusCounts = { open: all.length - summary.fixed, fixed: summary.fixed, all: all.length };

  return (
    <div className="v2s-page" data-testid="notebook-v2">
      <header>
        <h1 ref={heading} tabIndex={-1} className="font-serif text-step-3 font-bold outline-none">
          Notebook
        </h1>
        <p className="mt-1 text-ink-soft">Mistakes you saved from your marked papers. Try them again and watch the marks come back.</p>
      </header>

      {loading && !list ? (
        <p role="status" className="py-8 text-center text-ink-soft">
          Loading your notebook...
        </p>
      ) : null}
      {error ? (
        <Callout tone="pen" title="We could not load your notebook">
          {error}
          <div className="mt-3">
            <Button variant="secondary" onClick={reload}>
              Try again
            </Button>
          </div>
        </Callout>
      ) : null}
      {deleteError ? (
        <Callout tone="pen" title="Not deleted">
          {deleteError}
        </Callout>
      ) : null}

      {list && all.length > 0 ? (
        <>
          <Card className="flex flex-col gap-3 sm:p-6" aria-label="Marks recovered" role="region">
            <RecoveredMeter lost={summary.lost} recovered={summary.recovered} percent={summary.percent} />
            <p className="text-step--1 text-ink-soft">
              {summary.fixed} of {summary.entries} {summary.entries === 1 ? 'entry' : 'entries'} fixed. Entries you mark as fixed stay on this device.
            </p>
          </Card>

          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <SegmentedControl<StatusFilter>
                label="Show"
                value={filters.status}
                onChange={(status) => setFilters((f) => ({ ...f, status }))}
                options={[
                  { value: 'open', label: `To fix ${statusCounts.open}` },
                  { value: 'fixed', label: `Fixed ${statusCounts.fixed}` },
                  { value: 'all', label: `All ${statusCounts.all}` },
                ]}
              />
            </div>
            <div role="group" aria-label="Filter by cause" className="flex flex-wrap gap-2">
              <FilterChip on={filters.tag === null} onClick={() => setFilters((f) => ({ ...f, tag: null }))}>
                Any cause
              </FilterChip>
              {TAG_ORDER.map((t: MistakeTag) => (
                <FilterChip key={t} on={filters.tag === t} onClick={() => setFilters((f) => ({ ...f, tag: t }))}>
                  {TAG_LABEL[t]}
                </FilterChip>
              ))}
            </div>
            <div className="v2-scroll-x" data-scroll-x role="group" aria-label="Filter by topic, scrolls sideways">
              <div className="v2s-filters">
                <FilterChip on={filters.topic === null} onClick={() => setFilters((f) => ({ ...f, topic: null }))}>
                  All topics
                </FilterChip>
                {topics.map((t) => (
                  <FilterChip key={t.key} on={filters.topic === t.key} onClick={() => setFilters((f) => ({ ...f, topic: t.key }))}>
                    {t.topic} ({t.count})
                  </FilterChip>
                ))}
              </div>
            </div>
          </div>
        </>
      ) : null}

      {empty ? <EmptyState kind={empty} onShowAll={() => setFilters(NO_FILTERS)} onShowFixed={() => setFilters((f) => ({ ...f, status: 'fixed' }))} /> : null}

      {shown.length > 0 ? (
        <ul className="v2s-nb-grid" aria-label="Mistakes">
          {shown.map((m) => (
            <li key={m.id} className="min-w-0">
              <MistakeCard m={m} fixed={fixed.has(m.id)} onRetry={() => { setRetrying(m); setAttempt(''); }} onUnfix={() => unfix(m)} onDelete={() => void remove(m)} />
            </li>
          ))}
        </ul>
      ) : null}

      <Sheet open={!!retrying} onClose={() => setRetrying(null)} title={retrying ? `Retry question ${retrying.label}` : 'Retry'}>
        {retrying ? (
          <div className="flex flex-col gap-4" data-testid="retry-sheet">
            <p className="text-step--1 text-ink-soft">
              {retrying.topic} {retrying.board ? `· ${retrying.board}` : ''}
            </p>
            <div className="break-words">
              <MathText text={retrying.questionText} />
            </div>
            {retrying.note ? <MarginNote seed={retrying.id}>{retrying.note}</MarginNote> : null}
            <label className="flex flex-col gap-1 font-semibold">
              Have a go on paper, or type your working here
              <textarea
                value={attempt}
                onChange={(e) => setAttempt(e.target.value)}
                className="v2-focus min-h-[7rem] w-full rounded-t-sm border border-line-strong bg-surface-sunken p-3 text-[16px] font-normal text-ink"
              />
              <span className="text-step--1 font-normal text-ink-soft">Your attempt is not saved or marked. You decide whether you got it.</span>
            </label>
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => markFixed(retrying)}>I can do it now</Button>
              <Button variant="secondary" onClick={() => setRetrying(null)}>
                Not yet
              </Button>
              <ButtonLink href={`/jobs/${retrying.jobId}`} variant="quiet">
                Check the marked paper
              </ButtonLink>
            </div>
          </div>
        ) : null}
      </Sheet>
    </div>
  );
}

function EmptyState({ kind, onShowAll, onShowFixed }: { kind: 'none-saved' | 'all-fixed' | 'no-match'; onShowAll: () => void; onShowFixed: () => void }) {
  if (kind === 'none-saved') {
    return (
      <Card className="flex flex-col items-start gap-3 sm:p-6" data-testid="notebook-empty">
        <h2 className="font-serif text-step-2 font-semibold">Your notebook is empty</h2>
        <p className="max-w-prose text-ink-soft">
          When a marked paper shows a question where you lost marks, choose <strong>Add to notebook</strong> and it will wait here for you to try again.
        </p>
        <p className="font-serif text-step-1 italic text-pen">
          <Circle label="an example of a mistake worth saving" seed="empty">
            x² differentiates to 2x
          </Circle>
        </p>
        <ButtonLink href="/start">Mark a paper</ButtonLink>
      </Card>
    );
  }
  if (kind === 'all-fixed') {
    return (
      <div data-testid="notebook-all-fixed" className="flex flex-col gap-3">
        <Callout tone="positive" title="Every mistake is fixed">
          You have won back all the marks you saved. Nice and calm: nothing left to do here.
        </Callout>
        <div>
          <Button variant="secondary" onClick={onShowFixed}>
            See the fixed ones
          </Button>
        </div>
      </div>
    );
  }
  return (
    <Card className="flex flex-col items-start gap-3" data-testid="notebook-nomatch">
      <h2 className="font-serif text-step-1 font-semibold">Nothing matches those filters</h2>
      <p className="text-ink-soft">Try another topic or cause, or show everything.</p>
      <Button variant="secondary" onClick={onShowAll}>
        Clear filters
      </Button>
    </Card>
  );
}
