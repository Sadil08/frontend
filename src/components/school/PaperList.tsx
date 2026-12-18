'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button, Chip, Input, Sheet } from '@/ui/v2';
import { ActionError, DataTable, Empty, ErrorBox, Loading, PageHeader, Panel, SelectField, TextAreaField, useAction, useLoad, type Column } from '@/ui/admin/kit';
import { schoolPaperService } from '@/services/schoolPaperService';
import type { PaperType, SchoolPaperDto } from '@/types/school';

export const PAPER_TONE = { DRAFT: 'neutral', APPROVED: 'accent', ASSIGNED: 'positive' } as const;
const BLANK = { name: '', description: '', type: 'ESSAY' as PaperType };

/** Shared paper list + create, used by the SCHOOL_ADMIN and TEACHER consoles. */
export default function PaperList({ basePath }: { basePath: string }) {
  const router = useRouter();
  const list = useLoad(() => schoolPaperService.list(), 'papers');
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(BLANK);
  const [nameError, setNameError] = useState<string>();
  const action = useAction();

  const create = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return setNameError('Give the paper a name');
    setNameError(undefined);
    let created: SchoolPaperDto | undefined;
    const ok = await action.run(
      async () => (created = await schoolPaperService.create({ name: form.name.trim(), description: form.description.trim() || undefined, type: form.type })),
      'Paper created. Now add your questions',
    );
    // Drop the teacher straight onto the paper so it is obvious where questions are added.
    if (ok && created) router.push(`${basePath}/${created.id}`);
  };

  const columns: Column<SchoolPaperDto>[] = [
    {
      key: 'name',
      header: 'Name',
      primary: true,
      cell: (p) => (
        <Link href={`${basePath}/${p.id}`} className="v2-focus font-semibold">
          {p.name}
        </Link>
      ),
    },
    { key: 'type', header: 'Type', cell: (p) => p.type },
    { key: 'status', header: 'Status', cell: (p) => <Chip tone={PAPER_TONE[p.status]}>{p.status}</Chip> },
    { key: 'results', header: 'Results', cell: (p) => <Chip tone={p.resultsReleased ? 'positive' : 'neutral'}>{p.resultsReleased ? 'Released' : 'Hidden'}</Chip> },
  ];

  return (
    <>
      <PageHeader eyebrow="Teaching" title="Papers" area="">
        <Button
          onClick={() => {
            action.reset();
            setNameError(undefined);
            setOpen(true);
          }}
        >
          New paper
        </Button>
      </PageHeader>
      <Panel title="All papers">
        {list.error && !list.data ? <ErrorBox error={list.error} what="papers" onRetry={list.reload} /> : null}
        {list.loading && !list.data ? <Loading what="papers" /> : null}
        {list.data && list.data.length === 0 ? <Empty title="No papers yet">Create your first paper.</Empty> : null}
        {list.data && list.data.length > 0 ? <DataTable caption="Papers" columns={columns} rows={list.data} rowKey={(p) => p.id} /> : null}
      </Panel>
      <Sheet open={open} onClose={() => setOpen(false)} title="New paper">
        <form onSubmit={create} noValidate className="flex flex-col gap-3" aria-label="New paper">
          <Input label="Paper name" placeholder="End-of-term Physics test" autoComplete="off" value={form.name} error={nameError} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
          <TextAreaField label="Description" rows={2} value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} />
          <SelectField
            label="Type"
            value={form.type}
            onChange={(e) => setForm((f) => ({ ...f, type: e.target.value as PaperType }))}
            options={[
              { value: 'ESSAY', label: 'Essay / written' },
              { value: 'MCQ', label: 'MCQ' },
              { value: 'MIXED', label: 'Mixed' },
            ]}
          />
          <ActionError>{action.error}</ActionError>
          <div className="adm-actions">
            <Button type="submit" loading={action.busy} loadingLabel="Creating">
              Create
            </Button>
          </div>
        </form>
      </Sheet>
    </>
  );
}
