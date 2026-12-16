'use client';

/** The older import: pairs of PDFs become new (bundle) papers with their questions, one pair after another. */
import { useState, type DragEvent } from 'react';
import { Button, ButtonLink, Chip, Input, useToast } from '@/ui/v2';
import { adminService } from '@/services/adminService';
import type { AdminQuestionOptionDto } from '@/types/admin';
import { PageHeader, Panel, SelectField } from './kit';

type PaperType = 'MCQ' | 'ESSAY' | 'MIXED';
type Status = 'idle' | 'extracting' | 'creating' | 'saving' | 'done' | 'failed';
interface Pair {
  id: number;
  questionPaper: File | null;
  answerPaper: File | null;
  status: Status;
  saved: number;
  total: number;
  error?: string;
  result?: { paperId: number; paperName: string; questionCount: number };
}

const LABEL: Record<Status, string> = { idle: 'Waiting', extracting: 'Reading the PDF', creating: 'Creating the paper', saving: 'Saving questions', done: 'Done', failed: 'Failed' };
const BUSY: Status[] = ['extracting', 'creating', 'saving'];
let nextId = 0;
const blank = (): Pair => ({ id: ++nextId, questionPaper: null, answerPaper: null, status: 'idle', saved: 0, total: 0 });

function PdfField({ label, file, disabled, onFile }: { label: string; file: File | null; disabled: boolean; onFile: (f: File | null) => void }) {
  const toast = useToast();
  const drop = (e: DragEvent) => {
    e.preventDefault();
    if (disabled) return;
    const f = e.dataTransfer.files[0];
    if (f && f.type === 'application/pdf') onFile(f);
    else toast.push({ tone: 'pen', title: 'Please drop a PDF file' });
  };
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1 rounded-t-md border border-dashed border-line-strong p-3" onDragOver={(e) => e.preventDefault()} onDrop={drop}>
      <label className="flex flex-col gap-1 font-semibold">
        {label}
        <input
          type="file"
          accept=".pdf,application/pdf"
          disabled={disabled}
          className="v2-focus font-normal"
          onChange={(e) => {
            onFile(e.target.files?.[0] ?? null);
            e.target.value = '';
          }}
        />
      </label>
      {file ? (
        <p className="flex items-center gap-2 text-step--1">
          <span className="min-w-0 truncate">{file.name}</span>
          {!disabled ? (
            <Button variant="quiet" aria-label={`Remove ${file.name}`} onClick={() => onFile(null)}>
              Remove
            </Button>
          ) : null}
        </p>
      ) : (
        <p className="text-step--1 text-ink-soft">Choose a PDF or drop it here</p>
      )}
    </div>
  );
}

export function BatchImportScreen() {
  const [pairs, setPairs] = useState<Pair[]>(() => [blank()]);
  const [config, setConfig] = useState({ subject: '', lesson: '', defaultMarks: '5', maxFreeAttempts: '3', type: '' as PaperType | '', autoHide: true });
  const [running, setRunning] = useState(false);
  const toast = useToast();

  const patch = (id: number, p: Partial<Pair>) => setPairs((all) => all.map((x) => (x.id === id ? { ...x, ...p } : x)));
  const restart: Partial<Pair> = { status: 'idle', error: undefined, result: undefined, saved: 0, total: 0 };

  const run = async (pair: Pair) => {
    const defaultMarks = Number(config.defaultMarks) || 5;
    let paperId: number | undefined;
    try {
      patch(pair.id, { ...restart, status: 'extracting' });
      const { questions, questionImages, paperTitle, totalQuestions } = await adminService.importFromPdf({
        questionPaper: pair.questionPaper!,
        answerPaper: pair.answerPaper ?? undefined,
        subject: config.subject.trim() || undefined,
        lesson: config.lesson.trim() || undefined,
        paperType: config.type || undefined,
        defaultMarks,
      });
      if (!questions?.length) throw new Error('No questions could be extracted from the PDF');

      patch(pair.id, { status: 'creating' });
      const kinds = new Set(questions.map((q) => q.type));
      const type: PaperType = config.type || (kinds.size > 1 ? 'MIXED' : kinds.has('MCQ') ? 'MCQ' : 'ESSAY');
      const paperName = paperTitle?.trim() || `${pair.questionPaper!.name.replace(/\.pdf$/i, '')} – ${new Date().toLocaleDateString('en-GB')}`;
      const paper = await adminService.createPaper({
        name: paperName,
        description: `Auto-imported from PDF. ${totalQuestions} question${totalQuestions !== 1 ? 's' : ''}.`,
        type,
        maxFreeAttempts: config.maxFreeAttempts.trim() === '' ? 3 : Number(config.maxFreeAttempts),
        totalMarks: 100,
      });
      paperId = paper.id;

      patch(pair.id, { status: 'saving', total: questions.length });
      for (let i = 0; i < questions.length; i++) {
        const q = questions[i];
        const imageUrl = (questionImages ?? [])[i] ?? undefined;
        await adminService.addQuestion(paper.id, {
          text: q.text,
          type: q.type,
          marks: q.marks ?? defaultMarks,
          correctAnswerText: q.modelAnswer ?? '',
          imageUrl,
          requiresImageDisplay: !!imageUrl,
          // a question with a picture is shown as the picture only, when asked for
          hideQuestionText: config.autoHide && !!imageUrl,
          options: q.type === 'MCQ' && q.options ? (q.options as AdminQuestionOptionDto[]) : [],
          allowImageAnswer: q.type === 'ESSAY',
          answerTypeHint: q.type === 'ESSAY' ? 'essay' : undefined,
        });
        patch(pair.id, { saved: i + 1 });
      }
      patch(pair.id, { status: 'done', result: { paperId: paper.id, paperName, questionCount: questions.length } });
      return true;
    } catch (e) {
      const why = e instanceof Error ? e.message : 'Unknown error';
      patch(pair.id, { status: 'failed', error: paperId ? `${why} A paper (ID ${paperId}) was created with only part of its questions; check it before importing again.` : why });
      return false;
    }
  };

  const waiting = pairs.filter((p) => p.status === 'idle' || p.status === 'failed');
  const start = async () => {
    if (!waiting.length) return;
    if (waiting.some((p) => !p.questionPaper)) {
      toast.push({ tone: 'pen', title: 'One or more pairs are missing a question paper PDF' });
      return;
    }
    setRunning(true);
    let ok = 0;
    for (const pair of waiting) if (await run(pair)) ok++;
    setRunning(false);
    const failed = waiting.length - ok;
    toast.push(failed ? { tone: 'pen', title: `${ok} succeeded, ${failed} failed` } : { tone: 'positive', title: `All ${ok} paper${ok !== 1 ? 's' : ''} imported` });
  };
  const set = (k: keyof typeof config) => (e: { target: { value: string } }) => setConfig((c) => ({ ...c, [k]: e.target.value }));

  return (
    <>
      <PageHeader eyebrow="Content" title="Batch import (old)">
        <Button disabled={running || !waiting.length} loading={running} loadingLabel="Importing" onClick={() => void start()}>
          Start import ({waiting.length})
        </Button>
      </PageHeader>
      <p className="max-w-prose text-ink-soft">
        Each pair of PDFs becomes a new paper: the questions are read with AI, the paper is created and every question saved. One pair at a time, so one failure does not stop the rest. For the public
        catalogue use Import papers instead.
      </p>
      <Panel title="Settings">
        <div className="grid gap-3 sm:grid-cols-2">
          <Input label="Default marks per question" type="number" min={1} max={100} disabled={running} value={config.defaultMarks} onChange={set('defaultMarks')} />
          <Input label="Free attempts" type="number" min={0} max={99} disabled={running} value={config.maxFreeAttempts} onChange={set('maxFreeAttempts')} />
          <SelectField
            label="Paper type"
            disabled={running}
            value={config.type}
            onChange={set('type')}
            options={[
              { value: '', label: 'Detect from the questions' },
              { value: 'MCQ', label: 'MCQ' },
              { value: 'ESSAY', label: 'Essay' },
              { value: 'MIXED', label: 'Mixed' },
            ]}
          />
          <Input label="Subject (improves accuracy)" autoComplete="off" disabled={running} value={config.subject} onChange={set('subject')} />
          <Input label="Lesson or topic (optional)" autoComplete="off" disabled={running} value={config.lesson} onChange={set('lesson')} />
          <label className="flex items-center gap-2 self-end pb-2">
            <input type="checkbox" disabled={running} checked={config.autoHide} onChange={(e) => setConfig((c) => ({ ...c, autoHide: e.target.checked }))} />
            Show only the picture when a question has one
          </label>
        </div>
      </Panel>
      {pairs.map((p, i) => {
        const busy = BUSY.includes(p.status);
        const locked = busy || p.status === 'done' || running;
        return (
          <Panel key={p.id} title={`Pair ${i + 1}`} aside={<Chip tone={p.status === 'done' ? 'positive' : p.status === 'failed' ? 'pen' : busy ? 'accent' : 'neutral'}>{LABEL[p.status]}</Chip>}>
            <div className="flex flex-col gap-3 sm:flex-row">
              <PdfField label="Question paper" file={p.questionPaper} disabled={locked} onFile={(f) => patch(p.id, { ...restart, questionPaper: f })} />
              <PdfField label="Marking scheme (optional)" file={p.answerPaper} disabled={locked} onFile={(f) => patch(p.id, { ...restart, answerPaper: f })} />
            </div>
            {p.status === 'saving' ? (
              <p role="status" className="mt-2">
                {p.saved} of {p.total} questions saved
              </p>
            ) : null}
            {p.error ? (
              <p role="alert" className="mt-2 text-pen">
                {p.error}
              </p>
            ) : null}
            {p.result ? (
              <p className="mt-2">
                {p.result.paperName}: {p.result.questionCount} questions saved (ID {p.result.paperId})
              </p>
            ) : null}
            <div className="adm-actions mt-2">
              {p.result ? (
                <ButtonLink href={`/admin/papers/${p.result.paperId}/edit`} variant="secondary">
                  Open in editor
                </ButtonLink>
              ) : null}
              <Button variant="quiet" disabled={busy || running} aria-label={`Remove pair ${i + 1}`} onClick={() => setPairs((all) => all.filter((x) => x.id !== p.id))}>
                Remove pair
              </Button>
            </div>
          </Panel>
        );
      })}
      <div className="adm-actions">
        <Button variant="secondary" disabled={running} onClick={() => setPairs((all) => [...all, blank()])}>
          Add pair
        </Button>
      </div>
    </>
  );
}
