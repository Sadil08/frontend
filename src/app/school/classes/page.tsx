'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { Button, Chip, Input, Sheet } from '@/ui/v2';
import { ActionError, DataTable, Empty, ErrorBox, Loading, PageHeader, Panel, useAction, useLoad, type Column } from '@/ui/admin/kit';
import { schoolClassService } from '@/services/schoolService';
import type { SchoolClassDto } from '@/types/school';

const BLANK = { name: '', subject: '', yearGroup: '', teacherId: '' };

export default function SchoolClassesPage() {
  const list = useLoad(() => schoolClassService.list(), 'classes');
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(BLANK);
  const [errors, setErrors] = useState<{ name?: string; teacherId?: string }>({});
  const action = useAction();
  const field = (k: keyof typeof BLANK) => ({ value: form[k], onChange: (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value })) });

  const create = async (e: FormEvent) => {
    e.preventDefault();
    const v = {
      name: form.name.trim() ? undefined : 'Give the class a name',
      teacherId: form.teacherId.trim() && !/^\d+$/.test(form.teacherId.trim()) ? 'A user id is a number' : undefined,
    };
    setErrors(v);
    if (v.name || v.teacherId) return;
    const body = {
      name: form.name.trim(),
      subject: form.subject.trim() || undefined,
      yearGroup: form.yearGroup.trim() || undefined,
      teacherId: form.teacherId.trim() ? Number(form.teacherId) : null,
    };
    if (await action.run(() => schoolClassService.create(body), 'Class created')) {
      setOpen(false);
      setForm(BLANK);
      list.reload();
    }
  };

  const columns: Column<SchoolClassDto>[] = [
    {
      key: 'name',
      header: 'Class',
      primary: true,
      cell: (c) => (
        <Link href={`/school/classes/${c.id}`} className="v2-focus font-semibold">
          {c.name}
        </Link>
      ),
    },
    { key: 'subject', header: 'Subject', cell: (c) => c.subject || '—' },
    { key: 'year', header: 'Year group', cell: (c) => c.yearGroup || '—' },
    { key: 'code', header: 'Join code', cell: (c) => <Chip tone="neutral">{c.classCode}</Chip> },
    { key: 'teachers', header: 'Teachers', numeric: true, cell: (c) => c.teacherIds?.length ?? 0 },
  ];

  return (
    <>
      <PageHeader eyebrow="School" title="Classes" area="">
        <Button
          onClick={() => {
            action.reset();
            setErrors({});
            setOpen(true);
          }}
        >
          New class
        </Button>
      </PageHeader>
      <Panel title="All classes">
        {list.error && !list.data ? <ErrorBox error={list.error} what="classes" onRetry={list.reload} /> : null}
        {list.loading && !list.data ? <Loading what="classes" /> : null}
        {list.data && list.data.length === 0 ? <Empty title="No classes yet">Create your first class.</Empty> : null}
        {list.data && list.data.length > 0 ? <DataTable caption="Classes" columns={columns} rows={list.data} rowKey={(c) => c.id} /> : null}
      </Panel>
      <Sheet open={open} onClose={() => setOpen(false)} title="New class">
        <form onSubmit={create} noValidate className="flex flex-col gap-3" aria-label="New class">
          <Input label="Class name" placeholder="Grade 10 - Physics" autoComplete="off" error={errors.name} {...field('name')} />
          <Input label="Subject" placeholder="Physics" autoComplete="off" {...field('subject')} />
          <Input label="Year group" placeholder="G10" autoComplete="off" {...field('yearGroup')} />
          <Input label="Assign teacher (user id, optional)" hint="You can also assign teachers from the class page later." inputMode="numeric" autoComplete="off" error={errors.teacherId} {...field('teacherId')} />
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
