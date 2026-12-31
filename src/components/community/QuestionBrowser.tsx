'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import MathText from '@/components/workspace/MathText';
import { useAuth } from '@/context/AuthContext';
import { ui } from '@/components/mypapers/ui';
import { BOARDS, LEVELS, SUBJECTS, communityService, reasonOf, tagsOf, type ListParams, type QuestionSummary } from '@/services/communityService';
import { Tags, when } from './bits';

export default function QuestionBrowser({ initial }: { initial?: QuestionSummary[] }) {
  const { user } = useAuth();
  const [filters, setFilters] = useState<ListParams>({ sort: 'new' });
  const [search, setSearch] = useState('');
  const [items, setItems] = useState<QuestionSummary[] | null>(initial ?? null);
  const [page, setPage] = useState(0);
  const [more, setMore] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let live = true;
    setError('');
    communityService.list({ ...filters, page }).then(
      (r) => {
        if (!live) return;
        setItems((old) => (page === 0 ? r.items : [...(old ?? []), ...r.items]));
        setMore(r.more);
      },
      (e) => live && setError(reasonOf(e)),
    );
    return () => {
      live = false;
    };
  }, [filters, page]);

  const change = (next: ListParams) => {
    setPage(0);
    setFilters((f) => ({ ...f, ...next }));
  };
  const select = (name: 'board' | 'level' | 'subject', text: string, options: [string, string][]) => (
    <label className="block min-w-0">
      <span className="sr-only">{text}</span>
      <select className={ui.input} value={filters[name] ?? ''} onChange={(e) => change({ [name]: e.target.value || undefined })}>
        <option value="">{text}</option>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  );
  const filtered = !!(filters.q || filters.board || filters.level || filters.subject || filters.unanswered || filters.mine);

  return (
    <div className="space-y-t-md">
      <form role="search" className="flex gap-t-sm" onSubmit={(e) => { e.preventDefault(); change({ q: search.trim() || undefined }); }}>
        <input className={ui.input} type="search" aria-label="Search questions" placeholder="Search words, topic or paper code" value={search} onChange={(e) => setSearch(e.target.value)} />
        <button type="submit" className={ui.btnSecondary}>Search</button>
      </form>
      <div className="grid gap-t-sm sm:grid-cols-3">
        {select('subject', 'All subjects', SUBJECTS.map((s) => [s, s]))}
        {select('level', 'All levels', LEVELS)}
        {select('board', 'All exam boards', BOARDS)}
      </div>
      <div className="flex flex-wrap items-center gap-x-t-lg gap-y-t-xs text-step--1 text-ink">
        <label className="inline-flex min-h-[2.75rem] items-center gap-t-xs"><input type="checkbox" checked={!!filters.unanswered} onChange={(e) => change({ unanswered: e.target.checked || undefined })} /> Not answered yet</label>
        {user && <label className="inline-flex min-h-[2.75rem] items-center gap-t-xs"><input type="checkbox" checked={!!filters.mine} onChange={(e) => change({ mine: e.target.checked || undefined })} /> My questions</label>}
        <label className="inline-flex min-h-[2.75rem] items-center gap-t-xs">Sort
          <select className={`${ui.input} w-auto`} value={filters.sort} onChange={(e) => change({ sort: e.target.value })}>
            <option value="new">Newest</option>
            <option value="top">Most liked</option>
          </select>
        </label>
      </div>

      {error && <p role="alert" className={ui.alertError}>{error}</p>}
      {!items && !error && <p role="status" className={ui.muted}>Loading questions&hellip;</p>}
      {items && items.length === 0 && (
        <div className={ui.card}>
          <p className="text-step-0 text-ink">{filtered ? 'No questions match.' : 'No questions yet. Be the first to ask one.'}</p>
          <Link href="/questions/ask" className={`${ui.btnPrimary} mt-t-sm no-underline`}>Ask a question</Link>
        </div>
      )}
      <ul className="list-none space-y-t-sm p-0">
        {items?.map((q) => (
          <li key={q.id}>
            <article className={`${ui.card} relative hover:border-line-strong`}>
              <h2 className="break-words text-step-1 font-semibold text-ink">
                <Link href={`/questions/${q.id}`} className="v2-focus text-ink no-underline after:absolute after:inset-0"><MathText text={q.title} /></Link>
              </h2>
              {q.excerpt && <p className={`${ui.muted} mt-t-2xs line-clamp-2 break-words`}><MathText text={q.excerpt} /></p>}
              <Tags tags={tagsOf(q)} />
              <p className={`${ui.muted} mt-t-xs`}>
                <strong className={q.answers ? 'text-ink' : 'text-accent'}>{q.answers === 0 ? 'No answers yet' : `${q.answers} ${q.answers === 1 ? 'answer' : 'answers'}`}</strong>
                {q.answered && ' · solved'}{q.score > 0 && ` · ${q.score} ${q.score === 1 ? 'like' : 'likes'}`}{q.hasImages && ' · has a picture'} · {q.author} · {when(q.createdAt)}
              </p>
            </article>
          </li>
        ))}
      </ul>
      {more && <button type="button" className={ui.btnSecondary} onClick={() => setPage((p) => p + 1)}>Show more</button>}
    </div>
  );
}
