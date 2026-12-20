'use client';

/** Past-paper bundles: the list with add, edit and delete, one bundle's figures, and students' own bundles to approve. */
import { useState, type FormEvent } from 'react';
import { Button, ButtonLink, Chip, Input, SegmentedControl, Sheet } from '@/ui/v2';
import { adminService } from '@/services/adminService';
import { customBundleService, type CustomBundleDto } from '@/services/customBundleService';
import type { AdminBundleDto, BundleCreateDto } from '@/types/admin';
import type { ExamType, LessonDto, SubjectDto } from '@/types';
import { ActionError, ConfirmPanel, DataTable, Empty, ErrorBox, Loading, PageHeader, Pager, Panel, SelectField, TextAreaField, useAction, useLoad, type Column } from './kit';

type Open = { kind: 'form'; bundle: AdminBundleDto | null } | { kind: 'delete'; bundle: AdminBundleDto } | null;

export function BundlesScreen() {
  const data = useLoad(async () => {
    const [bundles, subjects, lessons, examTypes] = await Promise.all([adminService.getBundles(), adminService.getSubjects(), adminService.getLessons(), adminService.getExamTypes()]);
    return { bundles, subjects, lessons, examTypes: examTypes as ExamType[] };
  }, 'bundles');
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
      data.reload();
    }
  };
  const d = data.data;

  const columns: Column<AdminBundleDto>[] = [
    {
      key: 'name',
      header: 'Name',
      primary: true,
      cell: (b) => (
        <span className="flex flex-col gap-1">
          <span className="font-semibold">{b.name}</span>
          <span className="flex flex-wrap items-center gap-1">
            <Chip tone="neutral">{b.type}</Chip>
            {b.examTypeName ? <Chip tone="neutral">{b.examTypeName}</Chip> : null}
            {b.isPastPaper ? <Chip tone="accent">Past paper</Chip> : null}
            {b.hidden ? <Chip tone="neutral">Hidden</Chip> : null}
          </span>
        </span>
      ),
    },
    { key: 'price', header: 'Price', numeric: true, cell: (b) => `$${Number(b.price).toFixed(2)}` },
    { key: 'papers', header: 'Papers', numeric: true, cell: (b) => b.stats.totalPapers },
    { key: 'questions', header: 'Questions', numeric: true, cell: (b) => b.stats.totalQuestions },
    { key: 'students', header: 'Students', numeric: true, cell: (b) => b.stats.totalStudentsWithAccess },
    { key: 'attempts', header: 'Attempts', numeric: true, cell: (b) => b.stats.totalAttempts },
    {
      key: 'actions',
      header: 'Actions',
      wide: true,
      cell: (b) => (
        <div className="adm-actions">
          <ButtonLink href={`/admin/bundles/${b.id}/papers`} variant="secondary" aria-label={`Papers in ${b.name}`}>
            Papers
          </ButtonLink>
          <ButtonLink href={`/admin/bundles/${b.id}/stats`} variant="secondary" aria-label={`Figures for ${b.name}`}>
            Figures
          </ButtonLink>
          <Button variant="secondary" aria-label={`Edit ${b.name}`} onClick={() => show({ kind: 'form', bundle: b })}>
            Edit
          </Button>
          <Button variant="quiet" aria-label={`Delete ${b.name}`} onClick={() => show({ kind: 'delete', bundle: b })}>
            Delete
          </Button>
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader eyebrow="Content" title="Bundles">
        <Button disabled={!d} onClick={() => show({ kind: 'form', bundle: null })}>
          Add bundle
        </Button>
      </PageHeader>
      <Panel title="All bundles">
        {data.error && !d ? <ErrorBox error={data.error} what="bundles" onRetry={data.reload} /> : null}
        {data.loading && !d ? <Loading what="bundles" /> : null}
        {d && d.bundles.length === 0 ? <Empty title="No bundles yet">Add the first one.</Empty> : null}
        {d && d.bundles.length > 0 ? <DataTable caption="Bundles" columns={columns} rows={d.bundles} rowKey={(b) => b.id} /> : null}
      </Panel>
      <Sheet open={open?.kind === 'form'} onClose={close} title={open?.kind === 'form' && open.bundle ? 'Edit bundle' : 'Add bundle'}>
        {open?.kind === 'form' && d ? (
          <BundleForm
            bundle={open.bundle}
            subjects={d.subjects}
            lessons={d.lessons}
            examTypes={d.examTypes}
            busy={action.busy}
            error={action.error}
            onSave={(body) => void act(() => (open.bundle ? adminService.updateBundle(open.bundle.id, body) : adminService.createBundle(body)), open.bundle ? 'Bundle updated' : 'Bundle created')}
          />
        ) : null}
      </Sheet>
      <Sheet open={open?.kind === 'delete'} onClose={close} title="Delete bundle">
        {open?.kind === 'delete' ? (
          <ConfirmPanel
            title={`Delete ${open.bundle.name}?`}
            consequence={<p>This cannot be undone.</p>}
            confirmLabel="Delete bundle"
            danger
            busy={action.busy}
            error={action.error}
            onConfirm={() => void act(() => adminService.deleteBundle(open.bundle.id), 'Bundle deleted')}
            onBack={close}
          />
        ) : null}
      </Sheet>
    </>
  );
}

function BundleForm({ bundle, subjects, lessons, examTypes, busy, error, onSave }: { bundle: AdminBundleDto | null; subjects: SubjectDto[]; lessons: LessonDto[]; examTypes: ExamType[]; busy: boolean; error?: string; onSave: (body: BundleCreateDto) => void }) {
  const [v, setV] = useState({
    name: bundle?.name ?? '',
    description: bundle?.description ?? '',
    price: bundle ? String(bundle.price) : '',
    type: bundle?.type ?? '',
    examTypeId: bundle?.examTypeId ? String(bundle.examTypeId) : '',
    subjectId: bundle?.subjectId ? String(bundle.subjectId) : '',
    lessonId: bundle?.lessonId ? String(bundle.lessonId) : '',
    isPastPaper: !!bundle?.isPastPaper,
    hidden: !!bundle?.hidden,
  });
  const [problems, setProblems] = useState<Partial<Record<'name' | 'description' | 'price' | 'type' | 'examTypeId', string>>>({});
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => setV((x) => ({ ...x, [k]: e.target.value }));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const price = Number(v.price);
    const p = {
      name: v.name.trim() ? undefined : 'Name is required',
      price: v.price.trim() && price >= 0 ? undefined : 'Enter a price, 0 or more',
      type: v.type ? undefined : 'Type is required',
      examTypeId: v.examTypeId ? undefined : 'Exam type is required',
      description: v.description.trim() ? undefined : 'Description is required',
    };
    setProblems(p);
    if (Object.values(p).some(Boolean)) return;
    onSave({
      name: v.name.trim(),
      description: v.description.trim(),
      price,
      type: v.type as BundleCreateDto['type'],
      examTypeId: Number(v.examTypeId),
      isPastPaper: v.isPastPaper,
      hidden: v.hidden,
      subjectId: v.subjectId ? Number(v.subjectId) : undefined,
      lessonId: v.lessonId ? Number(v.lessonId) : undefined,
    } as BundleCreateDto);
  };
  const choose = (items: { id: number; name: string }[], empty: string) => [{ value: '', label: empty }, ...items.map((i) => ({ value: String(i.id), label: i.name }))];
  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3" aria-label={bundle ? 'Edit bundle' : 'Add bundle'}>
      <Input label="Name" autoComplete="off" value={v.name} error={problems.name} onChange={set('name')} />
      <Input label="Price in dollars" type="number" min={0} step="0.01" value={v.price} error={problems.price} onChange={set('price')} />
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
      <SelectField label="Exam type" value={v.examTypeId} onChange={set('examTypeId')} options={choose(examTypes, 'Select an exam type')} />
      <ActionError>{problems.examTypeId}</ActionError>
      <SelectField label="Subject (optional)" value={v.subjectId} onChange={set('subjectId')} options={choose(subjects, 'None')} />
      <SelectField label="Lesson (optional)" value={v.lessonId} onChange={set('lessonId')} options={choose(lessons, 'None')} />
      <TextAreaField label="Description" rows={4} value={v.description} onChange={set('description')} />
      <ActionError>{problems.description}</ActionError>
      <label className="flex items-center gap-2">
        <input type="checkbox" checked={v.isPastPaper} onChange={(e) => setV((x) => ({ ...x, isPastPaper: e.target.checked }))} />
        This is a past paper
      </label>
      <label className="flex items-center gap-2">
        <input type="checkbox" checked={v.hidden} onChange={(e) => setV((x) => ({ ...x, hidden: e.target.checked }))} />
        Hide from the public shelf (students who already own it keep it)
      </label>
      <ActionError>{error}</ActionError>
      <div className="adm-actions">
        <Button type="submit" loading={busy} loadingLabel="Saving">
          {bundle ? 'Save changes' : 'Create bundle'}
        </Button>
      </div>
    </form>
  );
}

export function BundleStatsScreen({ bundleId }: { bundleId: number }) {
  const data = useLoad(() => adminService.getBundleStats(bundleId), `bundle-${bundleId}`);
  const s = data.data;
  const ratio = (a: number, b: number) => (b > 0 ? (a / b).toFixed(1) : '0');
  return (
    <>
      <PageHeader eyebrow="Bundle figures" title={s?.bundleName ?? 'Bundle'}>
        <ButtonLink href="/admin/bundles" variant="secondary">
          Back to bundles
        </ButtonLink>
      </PageHeader>
      {data.error && !s ? <ErrorBox error={data.error} what="the figures" onRetry={data.reload} /> : null}
      {data.loading && !s ? <Loading what="the figures" /> : null}
      {s ? (
        <Panel title="Figures">
          <dl className="grid gap-4 sm:grid-cols-3">
            {(
              [
                ['Papers', s.totalPapers],
                ['Questions', s.totalQuestions],
                ['Students with access', s.totalStudentsWithAccess],
                ['Attempts', s.totalAttempts],
                ['Questions per paper', ratio(s.totalQuestions, s.totalPapers)],
                ['Attempts per student', ratio(s.totalAttempts, s.totalStudentsWithAccess)],
                ['Bundle ID', s.bundleId],
              ] as [string, string | number][]
            ).map(([label, value]) => (
              <div key={label}>
                <dt className="text-step--1 text-ink-soft">{label}</dt>
                <dd className="font-serif text-step-2 font-semibold tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
        </Panel>
      ) : null}
    </>
  );
}

const PAGE = 10;

export function CustomBundlesScreen() {
  const [tab, setTab] = useState<'pending' | 'approved'>('pending');
  const [pendingPage, setPendingPage] = useState(0);
  const [approvedPage, setApprovedPage] = useState(0);
  const pending = useLoad(() => customBundleService.admin.getPending(pendingPage, PAGE), `pending-${pendingPage}`);
  const approved = useLoad(() => customBundleService.admin.getApproved(approvedPage, PAGE), `approved-${approvedPage}`);
  const price = useLoad(() => customBundleService.getPricePerPaper(), 'price');
  const [draft, setDraft] = useState<string>();
  const priceAction = useAction();
  const approve = useAction();
  const list = tab === 'pending' ? pending : approved;
  const page = tab === 'pending' ? pendingPage : approvedPage;
  const d = list.data;
  const value = draft ?? (price.data !== undefined ? String(price.data) : '');

  const savePrice = async (e: FormEvent) => {
    e.preventDefault();
    const n = Number(value);
    if (!value.trim() || !(n >= 0)) return;
    if (await priceAction.run(() => customBundleService.admin.updatePrice(n), 'Price updated')) {
      setDraft(undefined);
      price.reload();
    }
  };

  const columns: Column<CustomBundleDto>[] = [
    {
      key: 'name',
      header: 'Bundle',
      primary: true,
      cell: (b) => (
        <span>
          <span className="font-semibold">{b.name}</span>
          {b.description ? <span className="block text-step--1 text-ink-soft">{b.description}</span> : null}
        </span>
      ),
    },
    { key: 'creator', header: 'Creator', cell: (b) => b.creatorName },
    { key: 'papers', header: 'Papers', numeric: true, cell: (b) => b.paperIds.length },
    { key: 'price', header: 'Price', numeric: true, cell: (b) => `$${Number(b.totalPrice ?? 0).toFixed(2)}` },
    { key: 'bought', header: 'Bought', cell: (b) => (b.purchasedAt ? new Date(b.purchasedAt).toLocaleDateString() : '—') },
    { key: 'status', header: 'Status', cell: (b) => <Chip tone={b.status === 'APPROVED' ? 'positive' : b.status === 'PURCHASED' ? 'caution' : 'neutral'}>{b.status}</Chip> },
    {
      key: 'actions',
      header: 'Actions',
      cell: (b) =>
        b.status === 'PURCHASED' ? (
          <Button
            disabled={approve.busy}
            aria-label={`Approve ${b.name}`}
            onClick={() =>
              void approve.run(() => customBundleService.admin.approveBundle(b.id), 'Bundle approved for public display').then((ok) => {
                if (ok) {
                  pending.reload();
                  approved.reload();
                }
              })
            }
          >
            Approve
          </Button>
        ) : null,
    },
  ];

  return (
    <>
      <PageHeader eyebrow="Content" title="Custom bundles" />
      <p className="max-w-prose text-ink-soft">Bundles students made themselves. Approve one to show it to everyone.</p>
      <Panel title="Price per paper">
        {price.error && price.data === undefined ? <ErrorBox error={price.error} what="the price" onRetry={price.reload} /> : null}
        <form onSubmit={savePrice} noValidate className="flex flex-wrap items-end gap-3" aria-label="Price per paper">
          <Input label="Price per paper in dollars" type="number" min={0} step="0.01" value={value} onChange={(e) => setDraft(e.target.value)} />
          <Button type="submit" disabled={draft === undefined || Number(draft) === price.data} loading={priceAction.busy} loadingLabel="Saving">
            Update price
          </Button>
        </form>
        <ActionError>{priceAction.error}</ActionError>
      </Panel>
      <Panel
        title={tab === 'pending' ? 'Waiting for approval' : 'Approved'}
        aside={
          <SegmentedControl
            label="Which bundles"
            value={tab}
            onChange={setTab}
            options={[
              { value: 'pending', label: `Waiting (${pending.data?.totalElements ?? 0})` },
              { value: 'approved', label: `Approved (${approved.data?.totalElements ?? 0})` },
            ]}
          />
        }
      >
        <ActionError>{approve.error}</ActionError>
        {list.error && !d ? <ErrorBox error={list.error} what="bundles" onRetry={list.reload} /> : null}
        {list.loading && !d ? <Loading what="bundles" /> : null}
        {d && d.content.length === 0 ? <Empty title={tab === 'pending' ? 'No bundles waiting' : 'No approved bundles yet'} /> : null}
        {d && d.content.length > 0 ? (
          <>
            <DataTable caption="Custom bundles" columns={columns} rows={d.content} rowKey={(b) => b.id} />
            <Pager page={page} totalPages={Math.ceil(d.totalElements / PAGE)} totalElements={d.totalElements} onPage={tab === 'pending' ? setPendingPage : setApprovedPage} noun="bundles" />
          </>
        ) : null}
      </Panel>
    </>
  );
}
