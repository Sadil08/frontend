'use client';

import { useEffect, useState } from 'react';
import { Button, Callout, Card, Chip } from '@/ui/v2';
import MathText from '@/components/workspace/MathText';
import { adminSchemeService, linesMarks, type SchemeItem } from '@/services/adminSchemeService';
import { Loading, PageHeader, useLoad } from './kit';

function Row({ paperId, item, onSaved }: { paperId: number; item: SchemeItem; onSaved: (i: SchemeItem) => void }) {
  const start = (item.lines ?? (item.official ? item.official.split('\n') : [])).join('\n');
  const [text, setText] = useState(start);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const sum = linesMarks(lines);
  const off = item.marks !== null && sum !== item.marks;
  const changed = text !== start;
  useEffect(() => setText(start), [start]);

  const save = async () => {
    setBusy(true);
    setError('');
    try {
      onSaved(await adminSchemeService.save(paperId, item.questionId, lines));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="m-0 font-serif text-step-1 font-semibold">Question {item.label}</h3>
        <Chip>{item.marks ?? '?'} marks</Chip>
        {item.lines === null ? <Chip tone="caution">Lines not written yet: the first marking writes them</Chip> : <Chip tone="positive">Lines in force</Chip>}
      </div>
      <div className="text-step-0 text-ink"><MathText text={item.text} /></div>
      <label className="flex flex-col gap-1 text-step--1 font-semibold">
        Mark scheme lines (one per row, starting with the mark code, e.g. &ldquo;M1 differentiates&rdquo;)
        <textarea className="min-h-[7rem] rounded-md border border-line-strong bg-surface-raised p-2 font-mono text-step--1 font-normal" value={text} onChange={(e) => setText(e.target.value)} />
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={() => void save()} loading={busy} loadingLabel="Saving" disabled={!changed || lines.length === 0}>Save lines</Button>
        <span className={off ? 'text-step--1 font-semibold text-caution' : 'text-step--1 text-ink-soft'}>
          The lines add up to {sum} of {item.marks ?? '?'} marks{off ? ': check them' : ''}
        </span>
        {error ? <span role="alert" className="text-step--1 text-negative">{error}</span> : null}
      </div>
    </Card>
  );
}

/** One catalog paper: its official mark-scheme lines, editable question by question. */
export default function SchemeEditor({ paperId }: { paperId: number }) {
  const load = useLoad(() => adminSchemeService.list(paperId), `scheme-${paperId}`);
  const [items, setItems] = useState<SchemeItem[] | null>(null);
  useEffect(() => {
    if (load.data) setItems(load.data);
  }, [load.data]);
  return (
    <div className="flex flex-col gap-4">
      <PageHeader eyebrow="Content" title="Official answers and mark scheme" />
      <Callout tone="info" title="What students are marked against">
        Each question&apos;s lines below are what the AI marks a student against. Check that the marks add up and the answers are right. A saved line set stays in force until you change it again.
      </Callout>
      {load.loading && !items ? <Loading what="the mark scheme" /> : null}
      {load.error ? <Callout tone="pen" title="Could not load this paper">{load.error.message}</Callout> : null}
      {(items ?? []).map((i) => (
        <Row key={i.questionId} paperId={paperId} item={i} onSaved={(n) => setItems((all) => (all ?? []).map((x) => (x.questionId === n.questionId ? n : x)))} />
      ))}
    </div>
  );
}
