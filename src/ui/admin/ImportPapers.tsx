'use client';

import Link from 'next/link';
import { useMemo, useRef, useState } from 'react';
import { Button, Callout, Card, Chip } from '@/ui/v2';
import { adminService } from '@/services/adminService';
import { adminImportService } from '@/services/adminImportService';
import { jobService } from '@/services/jobService';
import { myPaperService } from '@/services/myPaperService';
import { uploadService } from '@/services/uploadService';
import { RateLimitedError } from '@/services/apiErrors';
import { pairFiles, type PairedFiles } from '@/utils/pairFiles';
import type { PaperBoard } from '@/types/marking';
import { PageHeader, Panel, useLoad } from './kit';

type Step = 'waiting' | 'uploading' | 'reading' | 'publishing' | 'done' | 'failed';
interface Row {
  pair: PairedFiles<File>;
  title: string;
  include: boolean;
  step: Step;
  note: string;
  /** The catalog paper made, for the link to check its answers. */
  catalogId?: number;
}

const STEP_LABEL: Record<Step, string> = {
  waiting: 'Waiting',
  uploading: 'Uploading files',
  reading: 'Reading the questions',
  publishing: 'Reading the mark scheme and publishing',
  done: 'Published',
  failed: 'Failed',
};
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Drop many papers and mark schemes at once: they are paired by file name, read, and published to the catalog. */
export default function ImportPapers() {
  const bundles = useLoad(() => adminService.getBundles(), 'bundles');
  const [rows, setRows] = useState<Row[]>([]);
  const [unknown, setUnknown] = useState<File[]>([]);
  const [board, setBoard] = useState<PaperBoard>('CAMBRIDGE');
  const [level, setLevel] = useState('');
  const [bundleId, setBundleId] = useState<number | ''>('');
  const [running, setRunning] = useState(false);
  const stop = useRef(false);

  const patch = (i: number, p: Partial<Row>) => setRows((rs) => rs.map((r, k) => (k === i ? { ...r, ...p } : r)));

  const choose = (files: FileList | null) => {
    if (!files) return;
    const r = pairFiles(Array.from(files));
    setUnknown(r.unknown);
    setRows(r.pairs.map((pair) => ({ pair, title: pair.title, include: pair.questionPapers.length > 0, step: 'waiting', note: '' })));
  };

  /** One paper: upload, create, read (waiting out the per-minute limit), publish. */
  const importOne = async (i: number, row: Row) => {
    try {
      patch(i, { step: 'uploading', note: '' });
      const qp = [];
      for (const f of row.pair.questionPapers) qp.push((await uploadService.upload(f, 'QUESTION_PAPER')).fileId);
      const ms = [];
      for (const f of row.pair.markSchemes) ms.push((await uploadService.upload(f, 'MARK_SCHEME')).fileId);
      const made = await myPaperService.create({ title: row.title, subject: 'MATHS', board, level: level || undefined, questionPaperFileIds: qp, markSchemeFileIds: ms });
      patch(i, { step: 'reading' });
      let jobId = '';
      for (let tries = 0; ; tries++) {
        try {
          jobId = (await myPaperService.readQuestions(made.id)).jobId;
          break;
        } catch (e) {
          if (!(e instanceof RateLimitedError) || tries > 12) throw e;
          await sleep(10_000);
        }
      }
      for (;;) {
        const j = await jobService.get(jobId);
        if (j.state === 'DONE') break;
        if (j.state === 'FAILED') throw new Error(j.error ? `The questions could not be read: ${j.error}` : 'The questions could not be read');
        await sleep(3000);
      }
      patch(i, { step: 'publishing' });
      const out = await adminImportService.publish(made.id, { bundleId: bundleId === '' ? undefined : bundleId, title: row.title });
      patch(i, {
        catalogId: out.catalogPaperId,
        step: 'done',
        note: `${out.questions} questions, ${out.totalMarks} marks, ${out.withOfficialAnswer} with an official answer${ms.length === 0 ? ' (no mark scheme: students get an AI-written one)' : ''}`,
      });
    } catch (e) {
      patch(i, { step: 'failed', note: e instanceof Error ? e.message : 'Something went wrong' });
    }
  };

  const run = async () => {
    setRunning(true);
    stop.current = false;
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      if (!r.include || r.step === 'done' || stop.current) continue;
      await importOne(i, r);
    }
    setRunning(false);
  };

  const ready = useMemo(() => rows.filter((r) => r.include && r.step !== 'done').length, [rows]);

  return (
    <div className="flex flex-col gap-4">
      <PageHeader eyebrow="Content" title="Import papers" />
      <Callout tone="info" title="How this works">
        Choose many files at once. Question papers and mark schemes are paired by their file names (for example 9231_s22_qp_13 and 9231_s22_ms_13).
        Each paper is read by the AI, which costs a few cents, then published so it can be put in a bundle. You can check the questions and answers afterwards.
      </Callout>
      <Panel title="1. Choose files">
        <div className="flex flex-wrap items-end gap-4">
          <input type="file" multiple accept="application/pdf,image/*" aria-label="Question papers and mark schemes" onChange={(e) => choose(e.target.files)} disabled={running} />
          <label className="flex flex-col text-step--1">
            Board
            <select className="min-h-[44px] rounded-md border border-line-strong bg-surface-raised px-2" value={board} onChange={(e) => setBoard(e.target.value as PaperBoard)} disabled={running}>
              <option value="CAMBRIDGE">Cambridge</option>
              <option value="EDEXCEL">Edexcel</option>
              <option value="OTHER">Other</option>
            </select>
          </label>
          <label className="flex flex-col text-step--1">
            Level (optional)
            <input className="min-h-[44px] rounded-md border border-line-strong bg-surface-raised px-2" value={level} onChange={(e) => setLevel(e.target.value)} placeholder="A level" disabled={running} />
          </label>
          <label className="flex flex-col text-step--1">
            Add to bundle (optional)
            <select className="min-h-[44px] rounded-md border border-line-strong bg-surface-raised px-2" value={bundleId} onChange={(e) => setBundleId(e.target.value === '' ? '' : Number(e.target.value))} disabled={running}>
              <option value="">No bundle yet</option>
              {(bundles.data ?? []).map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
          </label>
        </div>
      </Panel>

      {rows.length > 0 ? (
        <Panel title={`2. Papers found (${rows.length})`}>
          <ul className="flex flex-col gap-2" aria-label="Papers to import">
            {rows.map((r, i) => (
              <li key={r.pair.key + i}>
                <Card className="flex flex-wrap items-center gap-3">
                  <input type="checkbox" aria-label={`Import ${r.title}`} checked={r.include} disabled={running || r.step === 'done' || r.pair.questionPapers.length === 0} onChange={(e) => patch(i, { include: e.target.checked })} />
                  <input className="min-h-[44px] min-w-[12rem] flex-1 rounded-md border border-line-strong bg-surface-raised px-2" aria-label="Title" value={r.title} disabled={running || r.step === 'done'} onChange={(e) => patch(i, { title: e.target.value })} />
                  <span className="text-step--1 text-ink-soft">
                    {r.pair.questionPapers.length} question paper file(s), {r.pair.markSchemes.length} mark scheme file(s)
                  </span>
                  {r.pair.questionPapers.length === 0 ? <Chip tone="caution">Mark scheme without a question paper</Chip> : null}
                  {r.pair.questionPapers.length > 0 && r.pair.markSchemes.length === 0 ? <Chip tone="caution">No mark scheme found</Chip> : null}
                  <Chip tone={r.step === 'done' ? 'positive' : r.step === 'failed' ? 'pen' : 'neutral'}>{STEP_LABEL[r.step]}</Chip>
                  {r.catalogId ? <Link href={`/admin/schemes/${r.catalogId}`} className="v2-focus min-h-[44px] font-semibold text-accent underline">Check the answers</Link> : null}
                  {r.catalogId ? <Link href={`/admin/figures/${r.catalogId}`} className="v2-focus min-h-[44px] font-semibold text-accent underline">Check the figures</Link> : null}
                  {r.note ? <span className="w-full text-step--1 text-ink-soft" role={r.step === 'failed' ? 'alert' : 'status'}>{r.note}</span> : null}
                </Card>
              </li>
            ))}
          </ul>
          {unknown.length > 0 ? (
            <p className="mt-2 text-step--1 text-ink-soft">
              Not used, because the name does not say whether it is a question paper or a mark scheme: {unknown.map((f) => f.name).join(', ')}.
            </p>
          ) : null}
          <div className="mt-3 flex gap-2">
            <Button onClick={() => void run()} loading={running} loadingLabel="Importing" disabled={ready === 0}>
              Import {ready} paper{ready === 1 ? '' : 's'}
            </Button>
            {running ? <Button variant="secondary" onClick={() => { stop.current = true; }}>Stop after this paper</Button> : null}
          </div>
        </Panel>
      ) : null}
    </div>
  );
}
