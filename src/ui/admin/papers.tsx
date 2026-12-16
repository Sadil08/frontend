'use client';

/** The catalogue of papers: search, add, edit, delete, and open one to work on its questions. */
import { useEffect, useState, type FormEvent } from 'react';
import { Button, ButtonLink, Card, Chip, Input, Sheet } from '@/ui/v2';
import { adminService } from '@/services/adminService';
import type { AdminBundleDto, AdminPaperDto, PaperCreateDto } from '@/types/admin';
import type { SubjectDto } from '@/types';
import { ActionError, ConfirmPanel, DataTable, Empty, ErrorBox, Loading, PageHeader, Pager, Panel, SelectField, TextAreaField, useAction, useLoad, type Column } from './kit';

const PAGE = 10;
type Open = { kind: 'form'; paper: AdminPaperDto | null } | { kind: 'delete'; paper: AdminPaperDto } | null;

export function PapersScreen() {
  const [draft, setDraft] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  // search as you type, once typing pauses
  useEffect(() => {
    const t = setTimeout(() => {
      setSearch((old) => {
        if (old !== draft.trim()) setPage(0);
        return draft.trim();
      });
    }, 300);
    return () => clearTimeout(t);
  }, [draft]);

  const list = useLoad(() => adminService.getPapers(search, page, PAGE), JSON.stringify([search, page]));
  const stats = useLoad(() => adminService.getSystemStats(), 'stats');
  const options = useLoad(async () => {
    const [bundles, subjects] = await Promise.all([adminService.getBundles(), adminService.getSubjects()]);
    return { bundles, subjects };
  }, 'paper-options');
  const action = useAction();
  const [open, setOpen] = useState<Open>(null);
  const show = (next: Open) => {
    action.reset();
    setOpen(next);
  };
  const close = () => setOpen(null);
  const act = async (fn: () => Promise<unknown>, done: string) => {
    if (await action.run(fn, done)) {
      close();
      list.reload();
      stats.reload();
    }
  };

  const d = list.data;
  const s = stats.data;
  const bundleName = (id: number) => options.data?.bundles.find((b) => b.id === id)?.name ?? `Bundle #${id}`;
  const columns: Column<AdminPaperDto>[] = [
    {
      key: 'name',
      header: 'Name',
      primary: true,
      cell: (p) => (
        <span className="flex flex-col items-start gap-1">
          <span className="font-semibold">{p.name}</span>
          <Chip tone="neutral">{p.type}</Chip>
        </span>
      ),
    },
    { key: 'bundles', header: 'Bundles', wide: true, cell: (p) => (p.bundleIds?.length ? p.bundleIds.map(bundleName).join(', ') : 'None') },
    { key: 'questions', header: 'Questions', numeric: true, cell: (p) => p.questions.length },
    { key: 'marks', header: 'Total marks', numeric: true, cell: (p) => p.totalMarks || <Chip tone="caution">Not set</Chip> },
    { key: 'max', header: 'Free attempts', numeric: true, cell: (p) => p.maxFreeAttempts },
    { key: 'attempts', header: 'Attempts', numeric: true, cell: (p) => p.totalAttempts },
    { key: 'average', header: 'Average score', numeric: true, cell: (p) => `${Number(p.averageScore ?? 0).toFixed(1)}%` },
    {
      key: 'actions',
      header: 'Actions',
      wide: true,
      cell: (p) => (
        <div className="adm-actions">
          <ButtonLink href={`/admin/papers/${p.id}/edit`} variant="secondary" aria-label={`Questions of ${p.name}`}>
            Questions
          </ButtonLink>
          <Button variant="secondary" aria-label={`Edit ${p.name}`} onClick={() => show({ kind: 'form', paper: p })}>
            Edit
          </Button>
          <Button variant="quiet" aria-label={`Delete ${p.name}`} onClick={() => show({ kind: 'delete', paper: p })}>
            Delete
          </Button>
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader eyebrow="Content" title="Papers">
        <ButtonLink href="/admin/batch-import" variant="secondary">
          Batch import (AI)
        </ButtonLink>
        <Button onClick={() => show({ kind: 'form', paper: null })}>Add paper</Button>
      </PageHeader>
      <div className="adm-kpis" role="group" aria-label="Totals">
        {(
          [
            ['Papers', s?.totalPapers ?? d?.totalElements],
            ['Questions', s?.totalQuestions],
            ['Attempts', s?.totalAttempts],
            ['Users', s?.totalUsers],
          ] as const
        ).map(([label, value]) => (
          <Card key={label} className="adm-kpi min-w-0">
            <small className="text-ink-soft">{label}</small>
            <b>{value ?? '–'}</b>
          </Card>
        ))}
      </div>
      <Panel title="All papers">
        <div className="mb-3 max-w-sm">
          <Input label="Search papers by name" type="search" autoComplete="off" value={draft} onChange={(e) => setDraft(e.target.value)} />
        </div>
        {list.error && !d ? <ErrorBox error={list.error} what="papers" onRetry={list.reload} /> : null}
        {list.loading && !d ? <Loading what="papers" /> : null}
        {d && d.content.length === 0 ? <Empty title={search ? 'No papers match' : 'No papers yet'} /> : null}
        {d && d.content.length > 0 ? (
          <>
            <DataTable caption="Papers" columns={columns} rows={d.content} rowKey={(p) => p.id} />
            <Pager page={page} totalPages={Math.ceil(d.totalElements / PAGE)} totalElements={d.totalElements} onPage={setPage} noun="papers" />
          </>
        ) : null}
      </Panel>

      <Sheet open={open?.kind === 'form'} onClose={close} title={open?.kind === 'form' && open.paper ? 'Edit paper' : 'Add paper'}>
        {open?.kind === 'form' ? (
          <PaperForm
            paper={open.paper}
            bundles={options.data?.bundles ?? []}
            subjects={options.data?.subjects ?? []}
            busy={action.busy}
            error={action.error}
            onSave={(body) => void act(() => (open.paper ? adminService.updatePaper(open.paper.id, body) : adminService.createPaper(body)), open.paper ? 'Paper updated' : 'Paper created')}
          />
        ) : null}
      </Sheet>
      <Sheet open={open?.kind === 'delete'} onClose={close} title="Delete paper">
        {open?.kind === 'delete' ? (
          <ConfirmPanel
            title={`Delete ${open.paper.name}?`}
            consequence={<p>All its questions are deleted with it.</p>}
            confirmLabel="Delete paper"
            danger
            busy={action.busy}
            error={action.error}
            onConfirm={() => void act(() => adminService.deletePaper(open.paper.id), 'Paper deleted')}
            onBack={close}
          />
        ) : null}
      </Sheet>
    </>
  );
}

function PaperForm({ paper, bundles, subjects, busy, error, onSave }: { paper: AdminPaperDto | null; bundles: AdminBundleDto[]; subjects: SubjectDto[]; busy: boolean; error?: string; onSave: (body: PaperCreateDto) => void }) {
  const [v, setV] = useState({
    name: paper?.name ?? '',
    description: paper?.description ?? '',
    videoUrl: paper?.videoUrl ?? '',
    type: paper?.type ?? '',
    subjectId: paper?.subjectId ? String(paper.subjectId) : '',
    totalMarks: paper ? String(paper.totalMarks ?? '') : '100',
    maxFreeAttempts: String(paper?.maxFreeAttempts ?? 3),
  });
  const [bundleIds, setBundleIds] = useState<number[]>(paper?.bundleIds ?? []);
  const [problems, setProblems] = useState<Partial<Record<keyof typeof v, string>>>({});
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => setV((x) => ({ ...x, [k]: e.target.value }));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const total = Number(v.totalMarks);
    const max = Number(v.maxFreeAttempts);
    const p = {
      name: v.name.trim() ? undefined : 'Name is required',
      description: v.description.trim() ? undefined : 'Description is required',
      videoUrl: v.videoUrl.trim() && !/^https?:\/\/\S+$/i.test(v.videoUrl.trim()) ? 'Enter a full web address' : undefined,
      type: v.type ? undefined : 'Type is required',
      totalMarks: Number.isInteger(total) && total >= 1 ? undefined : 'Total marks must be at least 1',
      maxFreeAttempts: Number.isInteger(max) && max >= 1 ? undefined : 'At least 1 attempt',
    };
    setProblems(p);
    if (Object.values(p).some(Boolean)) return;
    onSave({
      name: v.name.trim(),
      description: v.description.trim(),
      type: v.type as PaperCreateDto['type'],
      maxFreeAttempts: max,
      totalMarks: total,
      bundleIds,
      subjectId: v.subjectId ? Number(v.subjectId) : undefined,
      videoUrl: v.videoUrl.trim() || undefined,
    });
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3" aria-label={paper ? 'Edit paper' : 'Add paper'}>
      <Input label="Name" autoComplete="off" value={v.name} error={problems.name} onChange={set('name')} />
      <TextAreaField label="Description" rows={3} value={v.description} onChange={set('description')} />
      <ActionError>{problems.description}</ActionError>
      <Input label="Explained video address (optional)" hint="A video that explains this paper; students see it in their attempt history." type="url" autoComplete="off" value={v.videoUrl} error={problems.videoUrl} onChange={set('videoUrl')} />
      <SelectField
        label="Type"
        value={v.type}
        onChange={set('type')}
        options={[
          { value: '', label: 'Select a type' },
          { value: 'MCQ', label: 'MCQ only' },
          { value: 'ESSAY', label: 'Essay only' },
          { value: 'MIXED', label: 'Mixed (MCQ and essay)' },
        ]}
      />
      <ActionError>{problems.type}</ActionError>
      <fieldset className="flex max-h-40 flex-col gap-1 overflow-y-auto">
        <legend className="text-step-0 font-semibold">Bundles (optional)</legend>
        {bundles.length === 0 ? <p className="text-ink-soft">No bundles yet</p> : null}
        {bundles.map((b) => (
          <label key={b.id} className="flex items-center gap-2">
            <input type="checkbox" checked={bundleIds.includes(b.id)} onChange={(e) => setBundleIds((all) => (e.target.checked ? [...all, b.id] : all.filter((x) => x !== b.id)))} />
            {b.name}
          </label>
        ))}
      </fieldset>
      <SelectField label="Subject (optional, helps the AI read questions)" value={v.subjectId} onChange={set('subjectId')} options={[{ value: '', label: 'None' }, ...subjects.map((s) => ({ value: String(s.id), label: s.name }))]} />
      <Input label="Total marks" hint="Final scores are scaled to this value." type="number" min={1} value={v.totalMarks} error={problems.totalMarks} onChange={set('totalMarks')} />
      <Input label="Free attempts" type="number" min={1} value={v.maxFreeAttempts} error={problems.maxFreeAttempts} onChange={set('maxFreeAttempts')} />
      <ActionError>{error}</ActionError>
      <div className="adm-actions">
        <Button type="submit" loading={busy} loadingLabel="Saving">
          {paper ? 'Save changes' : 'Create paper'}
        </Button>
      </div>
    </form>
  );
}
