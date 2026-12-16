'use client';

/** Exam types, subjects and lessons: the small lists an admin keeps. Add and edit in a sheet; delete asks first. */
import { useState, type FormEvent, type ReactNode } from 'react';
import { Button, Input, Sheet, useToast } from '@/ui/v2';
import { adminService } from '@/services/adminService';
import { ApiError } from '@/services/apiErrors';
import type { ExamType, LessonDto, SubjectDto } from '@/types';
import { ConfirmPanel, DataTable, Empty, ErrorBox, Loading, PageHeader, Panel, SelectField, TextAreaField, useLoad, type Column, type Loaded } from './kit';

const errText = (e: unknown) => (e instanceof ApiError ? e.message : 'Something went wrong. Please try again.');

interface Item {
  id: number;
  name: string;
  description?: string;
}

interface Values {
  name: string;
  description: string;
  subjectId: string;
}

interface CrudProps<T extends Item> {
  noun: string;
  title: string;
  list: Loaded<T[]>;
  rows?: T[];
  columns?: Column<T>[];
  extraActions?: (row: T) => ReactNode;
  /** options of the required "Subject" field; left out when the form has none */
  subjects?: SubjectDto[];
  subjectOf?: (row: T) => number;
  deleteWarning: string;
  save: (id: number | null, v: Values) => Promise<unknown>;
  remove: (id: number) => Promise<unknown>;
}

/** One panel: the list, plus the add/edit and delete sheets. */
export function CrudPanel<T extends Item>({ noun, title, list, rows, columns = [], extraActions, subjects, subjectOf, deleteWarning, save, remove }: CrudProps<T>) {
  const [editing, setEditing] = useState<{ id: number | null } | null>(null);
  const [values, setValues] = useState<Values>({ name: '', description: '', subjectId: '' });
  const [errors, setErrors] = useState<{ name?: string; subjectId?: string }>({});
  const [doomed, setDoomed] = useState<T | null>(null);
  const [busy, setBusy] = useState(false);
  const [serverError, setServerError] = useState<string>();
  const toast = useToast();
  const data = rows ?? list.data;
  const Noun = noun.charAt(0).toUpperCase() + noun.slice(1);

  const open = (row?: T) => {
    setValues({ name: row?.name ?? '', description: row?.description ?? '', subjectId: row && subjectOf ? String(subjectOf(row)) : '' });
    setErrors({});
    setServerError(undefined);
    setEditing({ id: row?.id ?? null });
  };
  const run = async (action: () => Promise<unknown>, done: string, close: () => void) => {
    setBusy(true);
    setServerError(undefined);
    try {
      await action();
      toast.push({ tone: 'positive', title: done });
      close();
      list.reload();
    } catch (e) {
      setServerError(errText(e));
    } finally {
      setBusy(false);
    }
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const v = {
      name: values.name.trim() ? undefined : `Give the ${noun} a name`,
      subjectId: subjects && !values.subjectId ? 'Choose a subject' : undefined,
    };
    setErrors(v);
    if (v.name || v.subjectId || !editing) return;
    void run(
      () => save(editing.id, { ...values, name: values.name.trim(), description: values.description.trim() }),
      editing.id ? `${Noun} updated` : `${Noun} created`,
      () => setEditing(null),
    );
  };

  const all: Column<T>[] = [
    { key: 'name', header: 'Name', primary: true, cell: (r) => <span className="font-semibold">{r.name}</span> },
    ...columns,
    { key: 'description', header: 'Description', wide: true, cell: (r) => r.description || <span className="text-ink-faint">None</span> },
    {
      key: 'actions',
      header: 'Actions',
      wide: true,
      cell: (r) => (
        <div className="adm-actions">
          {extraActions?.(r)}
          <Button variant="secondary" aria-label={`Edit ${r.name}`} onClick={() => open(r)}>
            Edit
          </Button>
          <Button
            variant="quiet"
            aria-label={`Delete ${r.name}`}
            onClick={() => {
              setServerError(undefined);
              setDoomed(r);
            }}
          >
            Delete
          </Button>
        </div>
      ),
    },
  ];

  return (
    <Panel title={title} aside={<Button onClick={() => open()}>Add {noun}</Button>}>
      {list.error && !data ? <ErrorBox error={list.error} what={`${noun}s`} onRetry={list.reload} /> : null}
      {list.loading && !data ? <Loading what={`${noun}s`} /> : null}
      {data && data.length === 0 ? <Empty title={`No ${noun}s yet`}>Add the first one.</Empty> : null}
      {data && data.length > 0 ? <DataTable caption={title} columns={all} rows={data} rowKey={(r) => r.id} /> : null}

      <Sheet open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? `Edit ${noun}` : `Add ${noun}`}>
        <form onSubmit={submit} noValidate className="flex flex-col gap-3" aria-label={editing?.id ? `Edit ${noun}` : `Add ${noun}`}>
          <Input label="Name" autoComplete="off" value={values.name} error={errors.name} onChange={(e) => setValues((v) => ({ ...v, name: e.target.value }))} />
          <TextAreaField label="Description" hint="Optional" rows={3} value={values.description} onChange={(e) => setValues((v) => ({ ...v, description: e.target.value }))} />
          {subjects ? (
            <>
              <SelectField
                label="Subject"
                value={values.subjectId}
                onChange={(e) => setValues((v) => ({ ...v, subjectId: e.target.value }))}
                options={[{ value: '', label: 'Choose a subject' }, ...subjects.map((s) => ({ value: String(s.id), label: s.name }))]}
              />
              {errors.subjectId ? <p role="alert" className="text-step--1 text-pen">{errors.subjectId}</p> : null}
            </>
          ) : null}
          {serverError ? <p role="alert" className="text-pen">{serverError}</p> : null}
          <div className="adm-actions">
            <Button type="submit" loading={busy} loadingLabel="Saving">
              {editing?.id ? 'Save changes' : `Create ${noun}`}
            </Button>
          </div>
        </form>
      </Sheet>

      <Sheet open={!!doomed} onClose={() => setDoomed(null)} title={`Delete ${noun}`}>
        {doomed ? (
          <ConfirmPanel
            title={`Delete ${doomed.name}?`}
            consequence={<p>{deleteWarning}</p>}
            confirmLabel={`Delete ${noun}`}
            danger
            busy={busy}
            error={serverError}
            onConfirm={() => void run(() => remove(doomed.id), `${Noun} deleted`, () => setDoomed(null))}
            onBack={() => setDoomed(null)}
          />
        ) : null}
      </Sheet>
    </Panel>
  );
}

const saveLesson = (id: number | null, v: Values, subjectId: number) => {
  const body = { name: v.name, description: v.description, subjectId };
  return id ? adminService.updateLesson(id, body) : adminService.createLesson(body);
};

export function ExamTypesScreen() {
  const list = useLoad<ExamType[]>(() => adminService.getExamTypes(), 'exam-types');
  return (
    <>
      <PageHeader eyebrow="Content" title="Exam types" />
      <CrudPanel
        noun="exam type"
        title="All exam types"
        list={list}
        deleteWarning="It is removed for good. Papers that use it may stop the delete."
        save={(id, v) => {
          const body = { name: v.name, description: v.description };
          return id ? adminService.updateExamType(id, body) : adminService.createExamType(body);
        }}
        remove={(id) => adminService.deleteExamType(id)}
      />
    </>
  );
}

export function SubjectsScreen() {
  const list = useLoad<SubjectDto[]>(() => adminService.getSubjects(), 'subjects');
  const [managing, setManaging] = useState<SubjectDto | null>(null);
  return (
    <>
      <PageHeader eyebrow="Content" title="Subjects" />
      <CrudPanel
        noun="subject"
        title="All subjects"
        list={list}
        deleteWarning="It is removed for good. Bundles that use it may be affected."
        extraActions={(s) => (
          <Button variant="secondary" aria-label={`Lessons of ${s.name}`} onClick={() => setManaging(s)}>
            Lessons
          </Button>
        )}
        save={(id, v) => {
          const body = { name: v.name, description: v.description };
          return id ? adminService.updateSubject(id, body) : adminService.createSubject(body);
        }}
        remove={(id) => adminService.deleteSubject(id)}
      />
      {managing ? <SubjectLessons key={managing.id} subject={managing} onClose={() => setManaging(null)} /> : null}
    </>
  );
}

/** The lessons of one subject, on the page under the list (not in a dialog, so its own dialogs do not stack). */
function SubjectLessons({ subject, onClose }: { subject: SubjectDto; onClose: () => void }) {
  const list = useLoad<LessonDto[]>(async () => (await adminService.getLessons()).filter((l) => l.subjectId === subject.id), `lessons-${subject.id}`);
  return (
    <>
      <CrudPanel
        noun="lesson"
        title={`Lessons for ${subject.name}`}
        list={list}
        deleteWarning="It is removed for good. Questions that use it may stop the delete."
        save={(id, v) => saveLesson(id, v, subject.id)}
        remove={(id) => adminService.deleteLesson(id)}
      />
      <div className="adm-actions">
        <Button variant="quiet" onClick={onClose}>
          Close lessons
        </Button>
      </div>
    </>
  );
}

export function LessonsScreen() {
  const list = useLoad<LessonDto[]>(() => adminService.getLessons(), 'lessons');
  const subjects = useLoad<SubjectDto[]>(() => adminService.getSubjects(), 'subjects');
  const name = (id: number) => subjects.data?.find((s) => s.id === id)?.name ?? `Subject ${id}`;
  return (
    <>
      <PageHeader eyebrow="Content" title="Lessons" />
      {subjects.error && !subjects.data ? <ErrorBox error={subjects.error} what="subjects" onRetry={subjects.reload} /> : null}
      <CrudPanel
        noun="lesson"
        title="All lessons"
        list={list}
        columns={[{ key: 'subject', header: 'Subject', cell: (l) => name(l.subjectId) }]}
        subjects={subjects.data ?? []}
        subjectOf={(l) => l.subjectId}
        deleteWarning="It is removed for good. Questions that use it may stop the delete."
        save={(id, v) => saveLesson(id, v, Number(v.subjectId))}
        remove={(id) => adminService.deleteLesson(id)}
      />
    </>
  );
}
