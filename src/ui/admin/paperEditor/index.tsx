'use client';

/** One paper's questions: add, edit, delete, read pictures with AI (one by one or as a batch) and import from PDF. */
import { useState } from 'react';
import { Button, ButtonLink, Chip, Sheet } from '@/ui/v2';
import { adminService } from '@/services/adminService';
import { extractBatch, type BatchExtractionResult } from '@/services/batchExtractionService';
import type { AdminQuestionDto } from '@/types/admin';
import { ActionError, ConfirmPanel, Empty, ErrorBox, Loading, PageHeader, Panel, useAction, useLoad } from '../kit';
import MarksSummary from './MarksSummary';
import PdfImport from './PdfImport';
import QuestionForm from './QuestionForm';
import { keep, toDto, type Draft, type Field } from './question';
import MathText from '@/components/workspace/MathText';

interface Queued {
  file: File;
  questionId: number;
  field: Field;
}
interface Pending {
  draft: Draft;
  files: Map<Field, File>;
}
type Open = { kind: 'form'; question: AdminQuestionDto | null } | { kind: 'delete'; question: AdminQuestionDto } | null;

export function PaperEditorScreen({ paperId }: { paperId: number }) {
  const data = useLoad(async () => {
    const [paper, lessons, subjects] = await Promise.all([adminService.getPaper(paperId), adminService.getLessons(), adminService.getSubjects()]);
    return { paper, lessons, subjects };
  }, `paper-${paperId}`);
  const action = useAction();
  const batch = useAction();
  const [open, setOpen] = useState<Open>(null);
  const [importing, setImporting] = useState(false);
  /** pictures waiting for saved questions, keyed by question and field so a newer one replaces the older */
  const [queue, setQueue] = useState<Map<string, Queued>>(new Map());
  /** new questions not saved yet: they are created when the batch is processed */
  const [pending, setPending] = useState<Pending[]>([]);

  const back = (
    <ButtonLink href="/admin/papers" variant="secondary">
      Back to papers
    </ButtonLink>
  );
  const d = data.data;
  if (!d) {
    return (
      <>
        <PageHeader eyebrow="Paper" title="Questions">
          {back}
        </PageHeader>
        {data.error ? <ErrorBox error={data.error} what="this paper" onRetry={data.reload} /> : <Loading what="this paper" />}
      </>
    );
  }
  const { paper, lessons, subjects } = d;
  const questions = paper.questions;
  const waiting = queue.size + pending.length;

  const show = (next: Open) => {
    action.reset();
    setOpen(next);
  };
  const close = () => setOpen(null);

  const save = async (draft: Draft, files: Map<Field, File>) => {
    const existing = open?.kind === 'form' ? open.question : null;
    let id = existing?.id;
    const ok = await action.run(
      async () => {
        if (id) await adminService.updateQuestion(paperId, id, toDto(draft));
        else id = (await adminService.addQuestion(paperId, toDto(draft))).id;
      },
      existing ? 'Question updated' : 'Question added',
    );
    if (!ok) return;
    if (id && files.size) {
      setQueue((q) => {
        const next = new Map(q);
        files.forEach((file, field) => next.set(`${id}:${field}`, { file, questionId: id!, field }));
        return next;
      });
    }
    close();
    data.reload();
  };

  const processBatch = async () => {
    await batch.run(async () => {
      const items = [...queue.entries()].map(([key, q]) => ({ id: `e|${key}`, file: q.file }));
      pending.forEach((p, i) => p.files.forEach((file, field) => items.push({ id: `p|${i}|${field}`, file })));
      const { results } = await extractBatch(items);
      const found = new Map<string, BatchExtractionResult>(results.map((r) => [r.id, r]));

      // one update per saved question, so reading both its pictures does not overwrite one with the other
      for (const questionId of new Set([...queue.values()].map((q) => q.questionId))) {
        const q = questions.find((x) => x.id === questionId);
        if (!q) continue;
        const text = found.get(`e|${questionId}:question`);
        const answer = found.get(`e|${questionId}:modelAnswer`);
        await adminService.updateQuestion(paperId, questionId, {
          ...keep(q),
          ...(text ? { text: text.extractedText, imageUrl: text.imageUrl } : {}),
          ...(answer ? { correctAnswerText: answer.extractedText, modelAnswerImageUrl: answer.imageUrl } : {}),
        });
      }
      setQueue(new Map());

      let left = pending;
      for (let i = 0; i < pending.length; i++) {
        const text = found.get(`p|${i}|question`);
        const answer = found.get(`p|${i}|modelAnswer`);
        await adminService.addQuestion(
          paperId,
          toDto({
            ...pending[i].draft,
            ...(text ? { text: text.extractedText, imageUrl: text.imageUrl } : {}),
            ...(answer ? { correctAnswerText: answer.extractedText, modelAnswerImageUrl: answer.imageUrl } : {}),
          }),
        );
        left = left.filter((p) => p !== pending[i]);
        setPending(left);
      }
    }, 'Batch processed. All questions saved.');
    data.reload();
  };

  const hideAll = async (hide: boolean) => {
    await action.run(
      () => Promise.all(questions.map((q) => adminService.updateQuestion(paperId, q.id, { ...keep(q), hideQuestionText: hide }))),
      `Question text ${hide ? 'hidden' : 'shown'} for all questions`,
    );
    data.reload();
  };

  return (
    <>
      <PageHeader eyebrow="Paper" title={paper.name}>
        {back}
        <ButtonLink href={`/admin/preview/${paperId}`} variant="secondary">
          Student view
        </ButtonLink>
      </PageHeader>
      {paper.description ? <p className="max-w-prose text-ink-soft">{paper.description}</p> : null}
      <div className="flex flex-wrap gap-2">
        <Chip tone="neutral">{paper.type}</Chip>
        <Chip tone="neutral">{questions.length} questions</Chip>
        <Chip tone="neutral">{paper.totalAttempts} attempts</Chip>
        <Chip tone="neutral">Average score {Number(paper.averageScore ?? 0).toFixed(1)}%</Chip>
      </div>
      <MarksSummary allocated={questions.reduce((s, q) => s + q.marks, 0)} total={paper.totalMarks} />
      {waiting > 0 ? (
        <Panel title="Batch">
          <p className="mb-2">
            {waiting} waiting to be read by AI. Nothing queued is saved until you process it, and leaving this page drops it.
          </p>
          <ActionError>{batch.error}</ActionError>
          <div className="adm-actions">
            <Button loading={batch.busy} loadingLabel="Processing" onClick={() => void processBatch()}>
              Process batch ({waiting})
            </Button>
          </div>
        </Panel>
      ) : null}
      {importing ? (
        <PdfImport
          paperId={paperId}
          paperType={paper.type}
          subjects={subjects}
          lessons={lessons}
          onClose={() => {
            setImporting(false);
            data.reload();
          }}
          onSaved={() => {
            setImporting(false);
            data.reload();
          }}
        />
      ) : null}

      <Panel
        title="Questions"
        aside={
          <div className="adm-actions">
            <Button variant="secondary" disabled={importing} onClick={() => setImporting(true)}>
              Import from PDF
            </Button>
            <Button onClick={() => show({ kind: 'form', question: null })}>Add question</Button>
          </div>
        }
      >
        {questions.length > 0 ? (
          <label className="mb-3 flex items-center gap-2">
            <input type="checkbox" disabled={action.busy} checked={questions.every((q) => q.hideQuestionText)} onChange={(e) => void hideAll(e.target.checked)} />
            Hide all question text
          </label>
        ) : null}
        {!open ? <ActionError>{action.error}</ActionError> : null}
        {questions.length === 0 && pending.length === 0 ? <Empty title="No questions yet" /> : null}
        <ol className="flex flex-col gap-3">
          {questions.map((q, i) => (
            <li key={q.id} className="min-w-0 border-b border-line pb-3">
              <p className="whitespace-pre-wrap break-words">
                <strong>Q{i + 1}.</strong> <MathText text={q.text ?? ''} />
              </p>
              <p className="my-1 flex flex-wrap gap-2">
                <Chip tone="neutral">{q.type}</Chip>
                <Chip tone="neutral">{q.marks} marks</Chip>
              </p>
              {q.type === 'MCQ' && q.options?.length ? (
                <ul className="ml-4">
                  {q.options.map((o, j) => (
                    <li key={o.id ?? j} className={o.isCorrect ? 'font-semibold' : undefined}>
                      {String.fromCharCode(65 + j)}. <MathText text={o.text ?? ''} />
                      {o.isCorrect ? ' (correct)' : ''}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-ink-soft">Correct answer: <MathText text={q.correctAnswerText || '—'} /></p>
              )}
              <div className="adm-actions mt-2">
                <Button variant="secondary" aria-label={`Edit question ${i + 1}`} onClick={() => show({ kind: 'form', question: q })}>
                  Edit
                </Button>
                <Button variant="quiet" aria-label={`Delete question ${i + 1}`} onClick={() => show({ kind: 'delete', question: q })}>
                  Delete
                </Button>
              </div>
            </li>
          ))}
          {pending.map((p, i) => (
            <li key={`pending-${i}`} className="min-w-0 border-b border-line pb-3">
              <p className="break-words">
                <strong>Q{questions.length + i + 1}.</strong> {p.draft.text || 'Text will be read from the picture'}
              </p>
              <p className="my-1 flex flex-wrap gap-2">
                <Chip tone="caution">Queued for batch</Chip>
                <Chip tone="neutral">{p.draft.marks} marks</Chip>
              </p>
              <Button variant="quiet" aria-label={`Remove queued question ${i + 1}`} onClick={() => setPending((all) => all.filter((x) => x !== p))}>
                Remove
              </Button>
            </li>
          ))}
        </ol>
      </Panel>

      <Sheet open={open?.kind === 'form'} onClose={close} title={open?.kind === 'form' && open.question ? 'Edit question' : 'Add question'}>
        {open?.kind === 'form' ? (
          <QuestionForm
            paperId={paperId}
            question={open.question}
            lessons={lessons}
            busy={action.busy}
            error={action.error}
            onSave={(draft, files) => void save(draft, files)}
            onQueue={(draft, files) => {
              setPending((all) => [...all, { draft, files }]);
              close();
            }}
          />
        ) : null}
      </Sheet>
      <Sheet open={open?.kind === 'delete'} onClose={close} title="Delete question">
        {open?.kind === 'delete' ? (
          <ConfirmPanel
            title="Delete this question?"
            consequence={<p>It is removed from the paper.</p>}
            confirmLabel="Delete question"
            danger
            busy={action.busy}
            error={action.error}
            onConfirm={() =>
              void action.run(() => adminService.deleteQuestion(paperId, open.question.id), 'Question deleted').then((ok) => {
                if (ok) {
                  close();
                  data.reload();
                }
              })
            }
            onBack={close}
          />
        ) : null}
      </Sheet>
    </>
  );
}
