'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Button, Callout, Card, Chip, Input } from '@/ui/v2';
import { LinkButton as ButtonLink } from '@/components/v2student/legacy/LinkButton';
import { adminBundlePapersService, type PaperFilter, type PaperRow } from '@/services/adminBundlePapersService';
import { adminService } from '@/services/adminService';
import type { Page, SubjectDto } from '@/types';
import { Empty, Loading, PageHeader, Pager, SelectField } from './kit';

const SORTS = [
  { value: 'name', label: 'Name' },
  { value: 'newest', label: 'Newest first' },
  { value: 'marks', label: 'Most marks first' },
];
const TYPES = [
  { value: '', label: 'Any type' },
  { value: 'MCQ', label: 'Multiple choice' },
  { value: 'ESSAY', label: 'Essay' },
];

const blank: PaperFilter = { q: '', subjectId: '', type: '', sort: 'name', page: 0 };

/** Search box, subject, type and sort. Typing waits a moment, and any change goes back to the first page. */
function Filters({ value, onChange, subjects, examTypes, idPrefix }: { value: PaperFilter; onChange: (f: PaperFilter) => void; subjects: SubjectDto[]; examTypes?: { id: number; name: string }[]; idPrefix: string }) {
  const [text, setText] = useState(value.q);
  const latest = useRef(value);
  latest.current = value;
  useEffect(() => {
    if (text.trim() === latest.current.q) return;
    const t = setTimeout(() => onChange({ ...latest.current, q: text.trim(), page: 0 }), 300);
    return () => clearTimeout(t);
  }, [text]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <Input label="Search by name" type="search" id={`${idPrefix}-q`} value={text} onChange={(e) => setText(e.target.value)} hint="Every word must match, in any order." />
      {examTypes && examTypes.length > 0 ? (
        <SelectField label="Exam" id={`${idPrefix}-exam`} value={value.examTypeId ?? ''} onChange={(e) => onChange({ ...value, examTypeId: e.target.value, page: 0 })}
          options={[{ value: '', label: 'Any exam' }, ...examTypes.map((x) => ({ value: String(x.id), label: x.name }))]} />
      ) : null}
      <SelectField label="Subject" id={`${idPrefix}-subject`} value={value.subjectId} onChange={(e) => onChange({ ...value, subjectId: e.target.value, page: 0 })}
        options={[{ value: '', label: 'Any subject' }, ...subjects.map((s) => ({ value: String(s.id), label: s.name }))]} />
      <SelectField label="Type" id={`${idPrefix}-type`} value={value.type} onChange={(e) => onChange({ ...value, type: e.target.value, page: 0 })} options={TYPES} />
      <SelectField label="Sort by" id={`${idPrefix}-sort`} value={value.sort} onChange={(e) => onChange({ ...value, sort: e.target.value, page: 0 })} options={SORTS} />
    </div>
  );
}

/** Loads one page for a filter; a slower earlier answer never replaces a newer one. */
function usePage(load: (f: PaperFilter) => Promise<Page<PaperRow>>, filter: PaperFilter, version: number) {
  const [data, setData] = useState<Page<PaperRow> | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const seq = useRef(0);
  useEffect(() => {
    const mine = ++seq.current;
    setLoading(true);
    load(filter)
      .then((p) => mine === seq.current && (setData(p), setError('')))
      .catch((e) => mine === seq.current && setError(e instanceof Error ? e.message : 'Could not load papers'))
      .finally(() => mine === seq.current && setLoading(false));
  }, [filter, version]); // eslint-disable-line react-hooks/exhaustive-deps
  return { data, error, loading };
}

function PaperLine({ p, action }: { p: PaperRow; action: React.ReactNode }) {
  return (
    <li className="flex flex-wrap items-center gap-3 border-b border-line py-2 last:border-b-0">
      <span className="min-w-0 flex-1">
        <span className="block font-semibold [overflow-wrap:anywhere]">{p.name}</span>
        <span className="flex flex-wrap gap-1 pt-1">
          {p.subjectName ? <Chip tone="neutral">{p.subjectName}</Chip> : null}
          {p.type ? <Chip tone="neutral">{p.type}</Chip> : null}
          {p.totalMarks != null ? <Chip tone="neutral">{p.totalMarks} marks</Chip> : null}
        </span>
      </span>
      {action}
    </li>
  );
}

/** Admin: add papers to a bundle from a searchable, filtered catalogue, and take papers out. */
export default function BundlePapers({ bundleId }: { bundleId: number }) {
  const [subjects, setSubjects] = useState<SubjectDto[]>([]);
  const [examTypes, setExamTypes] = useState<{ id: number; name: string }[]>([]);
  const [mine, setMine] = useState<PaperFilter>(blank);
  const [cand, setCand] = useState<PaperFilter>(blank);
  const [version, setVersion] = useState(0);
  const [picked, setPicked] = useState<Map<number, PaperRow>>(new Map());
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ tone: 'info' | 'pen'; text: string } | null>(null);

  useEffect(() => {
    adminService.getSubjects().then(setSubjects).catch(() => setSubjects([]));
    adminService.getExamTypes().then(setExamTypes).catch(() => setExamTypes([]));
  }, []);

  const members = usePage(useCallback((f) => adminBundlePapersService.members(bundleId, f), [bundleId]), mine, version);
  const candidates = usePage(useCallback((f) => adminBundlePapersService.candidates(bundleId, f), [bundleId]), cand, version);

  const toggle = (p: PaperRow) =>
    setPicked((m) => {
      const n = new Map(m);
      if (n.has(p.id)) n.delete(p.id);
      else n.set(p.id, p);
      return n;
    });

  const addPicked = async () => {
    setBusy(true);
    setNote(null);
    try {
      const r = await adminBundlePapersService.add(bundleId, [...picked.keys()]);
      setNote({ tone: 'info', text: `${r.added} ${r.added === 1 ? 'paper' : 'papers'} added.` });
      setPicked(new Map());
      setVersion((v) => v + 1);
    } catch (e) {
      setNote({ tone: 'pen', text: e instanceof Error ? e.message : 'Could not add the papers' });
    } finally {
      setBusy(false);
    }
  };

  const remove = async (p: PaperRow) => {
    setBusy(true);
    setNote(null);
    try {
      await adminBundlePapersService.remove(bundleId, p.id);
      setNote({ tone: 'info', text: `${p.name} taken out of the bundle.` });
      setVersion((v) => v + 1);
    } catch (e) {
      setNote({ tone: 'pen', text: e instanceof Error ? e.message : 'Could not remove the paper' });
    } finally {
      setBusy(false);
    }
  };

  const pageOf = (d: Page<PaperRow> | null, f: PaperFilter, set: (f: PaperFilter) => void, noun: string) =>
    d ? <Pager page={f.page} totalPages={d.totalPages} totalElements={d.totalElements} onPage={(p) => set({ ...f, page: p })} noun={noun} /> : null;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader eyebrow="Content" title="Papers in this bundle">
        <ButtonLink href="/admin/bundles" variant="secondary">Back to bundles</ButtonLink>
      </PageHeader>
      <div role="status" aria-live="polite">
        {note ? <Callout tone={note.tone} title={note.text} /> : null}
      </div>

      <Card className="flex flex-col gap-4">
        <h2 className="font-serif text-step-2 font-bold">In this bundle{members.data ? ` (${members.data.totalElements})` : ''}</h2>
        <Filters value={mine} onChange={setMine} subjects={subjects} idPrefix="mine" />
        {members.error ? <Callout tone="pen" title="Could not load the bundle's papers">{members.error}</Callout> : null}
        {members.loading && !members.data ? <Loading what="the papers" /> : null}
        {members.data && members.data.content.length === 0 ? <Empty title={mine.q || mine.subjectId || mine.type ? 'No paper matches' : 'No papers yet'}>{mine.q || mine.subjectId || mine.type ? 'Change the filters to see more.' : 'Add papers below.'}</Empty> : null}
        <ul aria-label="Papers in this bundle" aria-busy={members.loading}>
          {(members.data?.content ?? []).map((p) => (
            <PaperLine key={p.id} p={p} action={<Button variant="quiet" disabled={busy} onClick={() => remove(p)} aria-label={`Take ${p.name} out of the bundle`}>Take out</Button>} />
          ))}
        </ul>
        {pageOf(members.data, mine, setMine, 'papers')}
      </Card>

      <Card className="flex flex-col gap-4">
        <h2 className="font-serif text-step-2 font-bold">Add papers</h2>
        <Filters value={cand} onChange={setCand} subjects={subjects} examTypes={examTypes} idPrefix="cand" />
        {candidates.error ? <Callout tone="pen" title="Could not search papers">{candidates.error}</Callout> : null}
        {candidates.loading && !candidates.data ? <Loading what="the papers" /> : null}
        {candidates.data && candidates.data.content.length === 0 ? <Empty title="No paper to add">Every paper that matches is already in the bundle, or nothing matches.</Empty> : null}
        <ul aria-label="Papers that can be added" aria-busy={candidates.loading}>
          {(candidates.data?.content ?? []).map((p) => (
            <PaperLine key={p.id} p={p} action={
              <label className="flex min-h-[44px] items-center gap-2 text-step-0">
                <input type="checkbox" className="h-5 w-5" checked={picked.has(p.id)} onChange={() => toggle(p)} />
                <span>Select<span className="v2-sr-only"> {p.name}</span></span>
              </label>
            } />
          ))}
        </ul>
        {pageOf(candidates.data, cand, setCand, 'papers')}
        <div className="flex flex-wrap items-center gap-3 border-t border-line pt-3">
          <Button disabled={busy || picked.size === 0} onClick={addPicked}>Add {picked.size || ''} selected {picked.size === 1 ? 'paper' : 'papers'}</Button>
          {picked.size > 0 ? <Button variant="quiet" onClick={() => setPicked(new Map())}>Clear selection</Button> : null}
          <span className="text-step--1 text-ink-soft">Your selection stays while you change pages or filters.</span>
        </div>
      </Card>
    </div>
  );
}
