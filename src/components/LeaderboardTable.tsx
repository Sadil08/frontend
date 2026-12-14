"use client";

import { useMemo, useState } from 'react';
import { LeaderboardEntry } from '@/types/leaderboardTypes';
import { Busy } from '@/components/v2student/legacy/kit';
import { Chip } from '@/ui/v2';

interface LeaderboardTableProps {
  entries: LeaderboardEntry[];
  currentUserId?: number;
  loading?: boolean;
}

type SortKey = 'rank' | 'marks' | 'timeTaken';

/**
 * Per-paper leaderboard: a real table with rank, student, score and time. Score and time can be sorted. The signed-in
 * student's row is marked with the word "You" as well as a tint. Wide tables scroll inside their own labelled region.
 */
export const LeaderboardTable: React.FC<LeaderboardTableProps> = ({ entries, loading = false }) => {
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: 'rank', dir: 1 });
  const rows = useMemo(() => {
    const copy = [...entries];
    // marks sort high to low first, time sorts low to high first; pressing again reverses
    copy.sort((a, b) => {
      if (sort.key === 'marks') return (b.marks - a.marks) * sort.dir;
      if (sort.key === 'timeTaken') return (a.timeTaken - b.timeTaken) * sort.dir;
      return (a.rank - b.rank) * sort.dir;
    });
    return copy;
  }, [entries, sort]);
  const me = entries.find((e) => e.isCurrentUser);

  const toggle = (key: SortKey) => setSort((s) => (s.key === key ? { key, dir: (s.dir * -1) as 1 | -1 } : { key, dir: 1 }));
  const ariaSort = (key: SortKey) => (sort.key === key ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none');
  // a render function, not a nested component: a component would remount on every sort and drop keyboard focus
  const sortButton = (k: SortKey, label: string) => (
    <button type="button" onClick={() => toggle(k)} className="v2-focus v2-state min-h-[44px] rounded-t-sm px-2 font-semibold text-ink hover:bg-surface-sunken">
      {label}
      <span className="v2-sr-only">, sort</span>
    </button>
  );

  if (loading) return <Busy label="Loading leaderboard" />;

  return (
    <div role="region" aria-label="Leaderboard rankings" className="rounded-t-lg border border-line bg-surface-raised">
      {rows.length === 0 ? (
        <p className="p-6 text-step-0 text-ink-soft">No entries yet. Be the first to opt in.</p>
      ) : (
        <div className="v2-scroll-x" data-scroll-x tabIndex={0} role="group" aria-label="Leaderboard table, scrolls sideways on small screens">
          <table className="w-full min-w-[19rem] border-collapse text-left text-step-0">
            <caption className="v2-sr-only">Ranked by marks</caption>
            <thead>
              <tr className="border-b border-line bg-surface-sunken">
                <th scope="col" aria-sort={ariaSort('rank')} className="px-1 py-1 sm:px-3">{sortButton('rank', 'Rank')}</th>
                <th scope="col" className="px-1 py-1 sm:px-3 font-semibold text-ink">Student</th>
                <th scope="col" aria-sort={ariaSort('marks')} className="px-1 py-1 sm:px-3">{sortButton('marks', 'Score')}</th>
                <th scope="col" aria-sort={ariaSort('timeTaken')} className="px-1 py-1 sm:px-3">{sortButton('timeTaken', 'Time')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={`${r.userId}-${r.rank}`} className={`border-b border-line last:border-0 ${r.isCurrentUser ? 'bg-accent-soft' : ''}`}>
                  <td className="px-2 py-3 sm:px-3 font-serif font-bold tabular-nums text-ink">#{r.rank}</td>
                  <td className="px-2 py-3 sm:px-3 text-ink">
                    <span className="inline-flex flex-wrap items-center gap-2">
                      <span className={r.isCurrentUser ? 'font-bold' : 'font-medium'}>{r.studentName}</span>
                      {r.isCurrentUser ? <Chip tone="accent" icon={false}>You</Chip> : null}
                    </span>
                  </td>
                  <td className="px-2 py-3 sm:px-3 tabular-nums text-ink">
                    <span className="font-bold">{r.marks}/{r.paperTotalMarks || 100}</span>
                    {r.percentage !== undefined && r.percentage !== null ? <span className="block text-step--1 text-ink-soft sm:ml-2 sm:inline">{r.percentage.toFixed(1)}%</span> : null}
                  </td>
                  <td className="px-2 py-3 sm:px-3 tabular-nums text-ink-soft">{r.timeTaken} min</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {me ? (
        <p className="flex flex-wrap justify-between gap-2 border-t border-line bg-accent-soft px-4 py-3 text-step-0 font-semibold text-accent-strong">
          <span>Your rank: #{me.rank}</span>
          <span>Score: {me.marks}/{me.paperTotalMarks || 100}{me.percentage !== undefined && me.percentage !== null ? ` (${me.percentage.toFixed(1)}%)` : ''}</span>
        </p>
      ) : null}
    </div>
  );
};
