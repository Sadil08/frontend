'use client';

import Link from 'next/link';
import { useMemo, useRef, useState } from 'react';
import { mistakeService } from '@/services/mistakeService';
import { Mistake, MistakeTag, MistakeTopic } from '@/types/marking';
import MathText from '@/components/workspace/MathText';
import { useLoad } from '@/components/mypapers/useLoad';
import { ui } from '@/components/mypapers/ui';
import { formatMarks } from '@/components/jobs/helpers';

const TAG_LABEL: Record<MistakeTag, string> = { CARELESS: 'Careless', CONCEPT: 'Concept', METHOD: 'Method', TIME: 'Time' };

/** subject -> total count, from the topics list */
export function subjectCounts(topics: MistakeTopic[]): { subject: string; count: number }[] {
  const m = new Map<string, number>();
  topics.forEach((t) => m.set(t.subject, (m.get(t.subject) ?? 0) + t.count));
  return [...m].map(([subject, count]) => ({ subject, count }));
}

export function groupByTopic(list: Mistake[]): { topic: string; items: Mistake[] }[] {
  const m = new Map<string, Mistake[]>();
  list.forEach((x) => m.set(x.topic, [...(m.get(x.topic) ?? []), x]));
  return [...m].map(([topic, items]) => ({ topic, items })).sort((a, b) => b.items.length - a.items.length || a.topic.localeCompare(b.topic));
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`inline-flex min-h-[2.75rem] items-center rounded-t-pill border px-t-sm text-step--1 font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus ${
        active ? 'border-accent bg-accent text-accent-on' : 'border-line-strong bg-surface-raised text-ink hover:bg-surface-sunken'
      }`}
    >
      {children}
    </button>
  );
}

export default function NotebookView() {
  const [subject, setSubject] = useState<string | null>(null);
  const [topic, setTopic] = useState<string | null>(null);
  const [grouped, setGrouped] = useState(false);
  const topics = useLoad<MistakeTopic[]>(() => mistakeService.topics(), []);
  const list = useLoad<Mistake[]>(
    () => mistakeService.list({ ...(subject ? { subject } : {}), ...(topic ? { topic } : {}) }),
    [subject, topic]
  );
  const [confirming, setConfirming] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  const subjects = useMemo(() => subjectCounts(topics.data ?? []), [topics.data]);
  const topicChips = useMemo(() => (topics.data ?? []).filter((t) => !subject || t.subject === subject), [topics.data, subject]);
  const total = (topics.data ?? []).reduce((n, t) => n + t.count, 0);

  async function remove(id: string) {
    setDeleteError(null);
    try {
      await mistakeService.remove(id);
      list.setData((list.data ?? []).filter((m) => m.id !== id));
      setConfirming(null);
      topics.reload();
      heading.current?.focus(); // the Delete button just disappeared: keep keyboard focus on the page
    } catch (e) {
      setDeleteError((e as Error).message);
    }
  }

  const items = list.data ?? [];
  const filtered = subject !== null || topic !== null;

  return (
    <div className="space-y-t-md">
      <div>
        <h1 ref={heading} tabIndex={-1} className={`${ui.h1} outline-none`}>My notebook</h1>
        <p className={ui.muted}>Mistakes you saved from your marked papers, so you can revisit them.</p>
      </div>

      {topics.data && topics.data.length > 0 && (
        <div className="space-y-t-xs">
          <div role="group" aria-label="Filter by subject" className="flex flex-wrap gap-t-xs">
            <Chip active={subject === null} onClick={() => { setSubject(null); setTopic(null); }}>All subjects ({total})</Chip>
            {subjects.map((s) => (
              <Chip key={s.subject} active={subject === s.subject} onClick={() => { setSubject(s.subject); setTopic(null); }}>{s.subject} ({s.count})</Chip>
            ))}
          </div>
          <div role="group" aria-label="Filter by topic" className="flex flex-wrap gap-t-xs">
            <Chip active={topic === null} onClick={() => setTopic(null)}>All topics</Chip>
            {topicChips.map((t) => (
              <Chip key={`${t.subject}/${t.topic}`} active={topic === t.topic && subject === t.subject} onClick={() => { setSubject(t.subject); setTopic(t.topic); }}>{t.topic} ({t.count})</Chip>
            ))}
          </div>
          <label className="flex min-h-[2.75rem] items-center gap-t-xs text-ink">
            <input type="checkbox" checked={grouped} onChange={(e) => setGrouped(e.target.checked)} /> Group by topic
          </label>
        </div>
      )}

      {list.loading && <p className={ui.muted} role="status">{list.data ? 'Updating your notebook...' : 'Loading your notebook...'}</p>}
      {list.error && (
        <div role="alert" className={ui.alertError}>{list.error} <button type="button" className={ui.btnLink} onClick={list.reload}>Try again</button></div>
      )}
      {deleteError && <p role="alert" className={ui.alertError}>{deleteError}</p>}

      {list.data && items.length === 0 && (
        <div className={ui.card} data-testid="notebook-empty">
          <h2 className={ui.h2}>{filtered ? 'Nothing matches those filters' : 'Your notebook is empty'}</h2>
          <p className={`${ui.muted} mt-t-2xs`}>
            {filtered ? 'Try another topic or subject.' : 'When a marked paper shows a mistake, choose Save to notebook and it will appear here.'}
          </p>
          {!filtered && <Link href="/start" className={`${ui.btnPrimary} mt-t-sm`}>Mark a paper</Link>}
        </div>
      )}

      {grouped
        ? groupByTopic(items).map((g) => (
            <section key={g.topic} aria-label={g.topic} className="space-y-t-xs">
              <h2 className={ui.h2}>{g.topic} <span className={ui.muted}>({g.items.length})</span></h2>
              {g.items.map((m) => <Entry key={m.id} m={m} confirming={confirming === m.id} setConfirming={setConfirming} onDelete={remove} />)}
            </section>
          ))
        : items.map((m) => <Entry key={m.id} m={m} confirming={confirming === m.id} setConfirming={setConfirming} onDelete={remove} />)}
    </div>
  );
}

function Entry({ m, confirming, setConfirming, onDelete }: { m: Mistake; confirming: boolean; setConfirming: (id: string | null) => void; onDelete: (id: string) => void }) {
  return (
    <article className={ui.card} data-testid="mistake">
      <div className="flex flex-wrap items-center gap-t-xs">
        <h3 className="font-semibold text-ink">Question {m.label}</h3>
        <span className="rounded-t-pill border border-line-strong bg-surface-sunken px-t-xs text-step--1 text-ink">{TAG_LABEL[m.tag] ?? m.tag}</span>
        <span className="rounded-t-pill border border-line-strong px-t-xs text-step--1 text-ink-soft">{m.topic}</span>
        <span className="ml-auto font-mono text-step--1 text-negative" role="img" aria-label={`${m.awarded} out of ${m.max} marks`}>
          {'−'}{Math.max(0, m.max - m.awarded)} lost ({formatMarks(m.awarded, m.max)})
        </span>
      </div>
      <p className="mt-t-xs text-ink"><MathText text={m.questionText} /></p>
      {m.note && <p className="mt-t-xs rounded-t-md bg-surface-sunken p-t-xs text-ink"><span className="font-medium">Your note: </span>{m.note}</p>}
      <div className="mt-t-sm flex flex-wrap items-center gap-t-sm">
        <Link href={`/jobs/${m.jobId}`} className={ui.btnLink}>See the marked paper</Link>
        {confirming ? (
          <span className="flex flex-wrap items-center gap-t-xs" role="group" aria-label="Confirm delete">
            <span className="text-ink">Delete this entry?</span>
            <button type="button" className={ui.btnDanger} onClick={() => onDelete(m.id)}>Yes, delete</button>
            <button type="button" className={ui.btnSecondary} onClick={() => setConfirming(null)}>Keep it</button>
          </span>
        ) : (
          <button type="button" className={ui.btnSecondary} onClick={() => setConfirming(m.id)} aria-label={`Delete notebook entry for question ${m.label}`}>Delete</button>
        )}
      </div>
    </article>
  );
}
