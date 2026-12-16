'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { Button, Chip, Input, Sheet } from '@/ui/v2';
import { ActionError, ConfirmPanel, DataTable, Empty, ErrorBox, Loading, PageHeader, Panel, SelectField, TextAreaField, useAction, useLoad, type Column } from '@/ui/admin/kit';
import { attemptReviewService, schoolPaperService, type AddQuestionBody } from '@/services/schoolPaperService';
import { schoolClassService } from '@/services/schoolService';
import type { SchoolAttemptReviewDto, SchoolClassDto, SchoolPaperDto, SchoolQuestionDto } from '@/types/school';
import { PAPER_TONE } from './PaperList';
import QuestionForm from './QuestionForm';
import ReviewPanel from './ReviewPanel';
import MathText from '@/components/workspace/MathText';

type Open =
  | { kind: 'question'; question: SchoolQuestionDto | null }
  | { kind: 'delete'; question: SchoolQuestionDto }
  | { kind: 'edit' }
  | { kind: 'assign' }
  | { kind: 'review'; attempt: SchoolAttemptReviewDto }
  | null;

const running = (a: SchoolAttemptReviewDto) => a.aiMarkingStatus === 'PENDING' || a.aiMarkingStatus === 'RUNNING';

/** Shared paper authoring + lifecycle surface (SCHOOL_ADMIN and TEACHER). */
export default function PaperDetail({ paperId }: { paperId: number }) {
  const data = useLoad(async () => {
    const [paper, questions] = await Promise.all([schoolPaperService.get(paperId), schoolPaperService.questions(paperId)]);
    // submissions only exist once the paper is assigned
    const attempts: SchoolAttemptReviewDto[] = paper.status === 'ASSIGNED' ? await attemptReviewService.forPaper(paperId).catch(() => []) : [];
    return { paper, questions, attempts };
  }, `paper-${paperId}`);
  const classes = useLoad<SchoolClassDto[]>(() => schoolClassService.list(), 'classes');
  const action = useAction();
  const [open, setOpen] = useState<Open>(null);

  // while any submission is still being AI-marked, poll so the teacher sees marks appear
  const anyMarking = data.data?.attempts.some(running) ?? false;
  const { reload } = data;
  useEffect(() => {
    if (!anyMarking) return;
    const t = setTimeout(reload, 5000);
    return () => clearTimeout(t);
  }, [anyMarking, data.data, reload]);

  const d = data.data;
  if (!d) {
    return data.error ? <ErrorBox error={data.error} what="this paper" onRetry={data.reload} /> : <Loading what="this paper" />;
  }
  const { paper, questions, attempts } = d;
  const draft = paper.status === 'DRAFT';
  const totalMarks = questions.reduce((s, q) => s + (q.marks || 0), 0);

  const act = async (fn: () => Promise<unknown>, done: string) => {
    const ok = await action.run(fn, done);
    if (ok) reload();
    return ok;
  };
  const actAndClose = async (fn: () => Promise<unknown>, done: string) => {
    if (await act(fn, done)) setOpen(null);
  };
  const show = (next: Open) => {
    action.reset();
    setOpen(next);
  };
  const close = () => setOpen(null);
  const saveQuestion = (body: AddQuestionBody) => {
    const q = open?.kind === 'question' ? open.question : null;
    void actAndClose(() => (q ? schoolPaperService.updateQuestion(paperId, q.id, body) : schoolPaperService.addQuestion(paperId, body)), q ? 'Question updated' : 'Question added');
  };

  const questionColumns: Column<SchoolQuestionDto & { n: number }>[] = [
    {
      key: 'q',
      header: 'Question',
      primary: true,
      cell: (q) => (
        <span>
          <span className="font-semibold">{q.n}.</span> {q.text ? <MathText text={q.text} /> : <em className="text-ink-faint">(picture only)</em>}
          {q.imageUrl ? <Chip tone="neutral" className="ml-2">Has picture</Chip> : null}
        </span>
      ),
    },
    { key: 'type', header: 'Type', cell: (q) => q.type },
    { key: 'marks', header: 'Marks', numeric: true, cell: (q) => q.marks },
    // questions only change while the paper is a draft
    ...(draft
      ? [
          {
            key: 'actions',
            header: 'Actions',
            wide: true,
            cell: (q: SchoolQuestionDto & { n: number }) => (
              <div className="adm-actions">
                <Button variant="secondary" aria-label={`Edit question ${q.n}`} onClick={() => show({ kind: 'question', question: q })}>
                  Edit
                </Button>
                <Button variant="quiet" aria-label={`Delete question ${q.n}`} onClick={() => show({ kind: 'delete', question: q })}>
                  Delete
                </Button>
              </div>
            ),
          },
        ]
      : []),
  ];

  const attemptColumns: Column<SchoolAttemptReviewDto>[] = [
    { key: 'student', header: 'Student', primary: true, cell: (r) => <span className="font-semibold">{r.studentName || `#${r.studentId}`}</span> },
    { key: 'status', header: 'Status', cell: (r) => <Chip tone="neutral">{r.status}</Chip> },
    {
      key: 'ai',
      header: 'AI mark',
      cell: (r) => (
        <span className="flex flex-wrap items-center gap-2">
          {r.aiFlagged ? (
            <Chip tone="caution">
              Flagged
            </Chip>
          ) : null}
          {running(r) ? <Chip tone="accent">Marking…</Chip> : r.aiMarkingStatus === 'FAILED' ? <Chip tone="pen">Failed</Chip> : (r.aiMark ?? '—')}
          {r.aiFlagged ? <span className="text-step--1 text-ink-soft">An answer contained text aimed at the AI marker. Do not rely on the AI marks; the student sees no mark until you set one in Review.</span> : null}
          {r.aiMarkingStatus === 'FAILED' ? <span className="text-step--1 text-ink-soft">{r.aiMarkingError || 'AI marking failed'}</span> : null}
        </span>
      ),
      wide: true,
    },
    { key: 'override', header: 'Override', numeric: true, cell: (r) => r.teacherOverrideMark ?? '—' },
    {
      key: 'effective',
      header: 'Effective',
      numeric: true,
      // while AI marking runs, aiMark only holds the MCQ part, so it is not shown as the total
      cell: (r) => <strong>{r.teacherOverrideMark != null ? r.effectiveMark : running(r) ? '…' : r.aiMarkingStatus === 'FAILED' ? '—' : (r.effectiveMark ?? '—')}</strong>,
    },
    {
      key: 'action',
      header: 'Action',
      wide: true,
      cell: (r) => (
        <div className="adm-actions">
          <Button variant="secondary" aria-label={`Review ${r.studentName || r.studentId}`} onClick={() => show({ kind: 'review', attempt: r })}>
            Review
          </Button>
          {r.aiMarkingStatus === 'FAILED' ? (
            <Button variant="secondary" disabled={action.busy} onClick={() => void act(() => attemptReviewService.retryAiMarking(r.id), 'AI marking restarted')}>
              Retry AI
            </Button>
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader eyebrow="Paper" title={paper.name} area="">
        <Chip tone={PAPER_TONE[paper.status]}>{paper.status}</Chip>
      </PageHeader>
      <Panel title="Details">
        <dl className="grid gap-3 sm:grid-cols-4">
          <Fact label="Type">{paper.type}</Fact>
          <Fact label="Total marks">{totalMarks}</Fact>
          <Fact label="Results">{paper.resultsReleased ? 'Released' : 'Hidden'}</Fact>
          <Fact label="Description">{paper.description || '—'}</Fact>
        </dl>
        <div className="adm-actions mt-3">
          {draft ? (
            <>
              <Button variant="secondary" onClick={() => show({ kind: 'edit' })}>
                Edit details
              </Button>
              <Button disabled={questions.length === 0 || action.busy} onClick={() => void act(() => schoolPaperService.approve(paperId), 'Paper approved')}>
                Approve
              </Button>
            </>
          ) : null}
          {paper.status === 'APPROVED' ? <Button onClick={() => show({ kind: 'assign' })}>Assign to class</Button> : null}
          {paper.status === 'ASSIGNED' && !paper.resultsReleased ? (
            <Button disabled={action.busy} onClick={() => void act(() => schoolPaperService.releaseResults(paperId), 'Results released')}>
              Release results
            </Button>
          ) : null}
        </div>
        {!open ? <ActionError>{action.error}</ActionError> : null}
      </Panel>

      <Panel title={`Questions (${questions.length})`} aside={draft ? <Button onClick={() => show({ kind: 'question', question: null })}>Add question</Button> : undefined}>
        {questions.length ? (
          <DataTable caption="Questions" columns={questionColumns} rows={questions.map((q, i) => ({ ...q, n: i + 1 }))} rowKey={(q) => q.id} />
        ) : (
          <Empty title="No questions yet">Add at least one before approving the paper.</Empty>
        )}
      </Panel>

      {paper.status === 'ASSIGNED' ? (
        <Panel title={`Submissions (${attempts.length})`}>
          {attempts.length ? <DataTable caption="Submissions" columns={attemptColumns} rows={attempts} rowKey={(r) => r.id} /> : <Empty title="No submissions yet" />}
        </Panel>
      ) : null}

      <Sheet open={open?.kind === 'question'} onClose={close} title={open?.kind === 'question' && open.question ? 'Edit question' : 'Add question'}>
        {open?.kind === 'question' ? <QuestionForm paperId={paperId} question={open.question} busy={action.busy} error={action.error} onSave={saveQuestion} /> : null}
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
            onConfirm={() => void actAndClose(() => schoolPaperService.deleteQuestion(paperId, open.question.id), 'Question deleted')}
            onBack={close}
          />
        ) : null}
      </Sheet>
      <Sheet open={open?.kind === 'edit'} onClose={close} title="Edit paper details">
        {open?.kind === 'edit' ? (
          <EditDetails paper={paper} busy={action.busy} error={action.error} onSave={(body) => void actAndClose(() => schoolPaperService.update(paperId, body), 'Paper updated')} />
        ) : null}
      </Sheet>
      <Sheet open={open?.kind === 'assign'} onClose={close} title="Assign to class">
        {open?.kind === 'assign' ? (
          <Assign classes={classes.data ?? []} busy={action.busy} error={action.error} onAssign={(body) => void actAndClose(() => schoolPaperService.assign(paperId, body), 'Paper assigned')} />
        ) : null}
      </Sheet>
      <Sheet open={open?.kind === 'review'} onClose={close} title={open?.kind === 'review' && open.attempt.studentName ? `Review: ${open.attempt.studentName}` : 'Review'}>
        {open?.kind === 'review' ? (
          <ReviewPanel
            attempt={open.attempt}
            totalMarks={totalMarks}
            busy={action.busy}
            error={action.error}
            onOverride={(mark, note) => void actAndClose(() => attemptReviewService.override(open.attempt.id, mark, note), 'Mark overridden')}
          />
        ) : null}
      </Sheet>
    </>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-step--1 text-ink-soft">{label}</dt>
      <dd className="break-words">{children}</dd>
    </div>
  );
}

function EditDetails({ paper, busy, error, onSave }: { paper: SchoolPaperDto; busy: boolean; error?: string; onSave: (body: { name: string; description?: string }) => void }) {
  const [name, setName] = useState(paper.name);
  const [description, setDescription] = useState(paper.description ?? '');
  const [nameError, setNameError] = useState<string>();
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setNameError('Give the paper a name');
    onSave({ name: name.trim(), description });
  };
  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3" aria-label="Edit paper details">
      <Input label="Paper name" autoComplete="off" value={name} error={nameError} onChange={(e) => setName(e.target.value)} />
      <TextAreaField label="Description" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
      <ActionError>{error}</ActionError>
      <div className="adm-actions">
        <Button type="submit" loading={busy} loadingLabel="Saving">
          Save
        </Button>
      </div>
    </form>
  );
}

function Assign({ classes, busy, error, onAssign }: { classes: SchoolClassDto[]; busy: boolean; error?: string; onAssign: (body: { classId: number; examWindowStart?: string; examWindowEnd?: string; timeLimitMinutes?: number }) => void }) {
  const [classId, setClassId] = useState('');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [limit, setLimit] = useState('');
  const [problem, setProblem] = useState<string>();
  const today = new Date();
  const min = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}T00:00`;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const minutes = limit.trim() ? Number(limit) : undefined;
    const bad = !classId
      ? 'Pick a class'
      : (start && !end) || (!start && end)
        ? 'Give both a start and an end for the exam window, or neither.'
        : start && (start < min || end <= start)
          ? 'The window must start today or later and end after it starts.'
          : minutes !== undefined && !(Number.isInteger(minutes) && minutes >= 1 && minutes <= 600)
            ? 'The time limit is 1 to 600 minutes.'
            : undefined;
    setProblem(bad);
    if (bad) return;
    onAssign({
      classId: Number(classId),
      examWindowStart: start ? new Date(start).toISOString() : undefined,
      examWindowEnd: end ? new Date(end).toISOString() : undefined,
      timeLimitMinutes: minutes,
    });
  };
  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3" aria-label="Assign to class">
      <SelectField
        label="Class"
        value={classId}
        onChange={(e) => setClassId(e.target.value)}
        options={[{ value: '', label: 'Select a class' }, ...classes.map((c) => ({ value: String(c.id), label: `${c.name}${c.subject ? ` (${c.subject})` : ''}` }))]}
      />
      <Input label="Exam window opens (optional)" type="datetime-local" min={min} value={start} onChange={(e) => setStart(e.target.value)} />
      <Input label="Exam window closes (optional)" type="datetime-local" min={start || min} value={end} onChange={(e) => setEnd(e.target.value)} />
      <Input label="Time limit in minutes (optional)" type="number" min={1} max={600} value={limit} onChange={(e) => setLimit(e.target.value)} />
      <ActionError>{problem ?? error}</ActionError>
      <div className="adm-actions">
        <Button type="submit" loading={busy} loadingLabel="Assigning">
          Assign
        </Button>
      </div>
    </form>
  );
}
