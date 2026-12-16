'use client';

import { useState, type FormEvent } from 'react';
import { Button, Chip, Input, Sheet, useToast } from '@/ui/v2';
import { ActionError, ConfirmPanel, DataTable, Empty, ErrorBox, Loading, PageHeader, Panel, SelectField, useAction, useLoad, type Column } from '@/ui/admin/kit';
import { enrolmentReviewService, schoolClassService, schoolTeacherService } from '@/services/schoolService';
import type { SchoolEnrolmentDto, SchoolTeacherDto } from '@/types/school';

const TONE = { PENDING: 'caution', ACTIVE: 'positive', REJECTED: 'pen', REMOVED: 'neutral' } as const;

/**
 * Shared class-management surface used by the SCHOOL_ADMIN (/school) and TEACHER (/teacher)
 * consoles. Teacher roster management (assign/remove teachers) is SCHOOL_ADMIN-only, gated by
 * {@code canManageTeachers}.
 */
export default function ClassManager({ classId, canManageTeachers }: { classId: number; canManageTeachers: boolean }) {
  const data = useLoad(async () => {
    const [cls, enrolments] = await Promise.all([schoolClassService.get(classId), enrolmentReviewService.list(classId)]);
    // the teacher list only supplies names: without it the roster still shows ids
    const teachers: SchoolTeacherDto[] = await schoolTeacherService.list().catch(() => []);
    return { cls, enrolments, teachers };
  }, `class-${classId}`);
  const action = useAction();
  const toast = useToast();
  const [assigning, setAssigning] = useState(false);
  const [teacherId, setTeacherId] = useState('');
  const [enrolling, setEnrolling] = useState(false);
  const [email, setEmail] = useState('');
  const [fieldError, setFieldError] = useState<string>();
  const [removing, setRemoving] = useState<number | null>(null);

  const d = data.data;
  if (!d) {
    return data.error ? <ErrorBox error={data.error} what="this class" onRetry={data.reload} /> : <Loading what="this class" />;
  }
  const { cls, enrolments, teachers } = d;
  const teacherName = (id: number) => {
    const t = teachers.find((x) => x.id === id);
    return t ? `${t.name} (${t.email})` : `User #${id}`;
  };
  const assigned = new Set(cls.teacherIds ?? []);
  const available = teachers.filter((t) => !assigned.has(t.id));

  const act = async (fn: () => Promise<unknown>, done: string) => {
    const ok = await action.run(fn, done);
    if (ok) data.reload();
    return ok;
  };
  const openSheet = (set: (v: boolean) => void) => {
    action.reset();
    setFieldError(undefined);
    set(true);
  };
  const assign = async (e: FormEvent) => {
    e.preventDefault();
    if (!teacherId) return setFieldError('Pick a teacher');
    if (await act(() => schoolClassService.assignTeacher(classId, Number(teacherId)), 'Teacher assigned')) {
      setAssigning(false);
      setTeacherId('');
    }
  };
  const enrol = async (e: FormEvent) => {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setFieldError('Enter a valid email address');
    if (await act(() => enrolmentReviewService.directEnrol(classId, email.trim()), 'Student enrolled')) {
      setEnrolling(false);
      setEmail('');
    }
  };

  const students: Column<SchoolEnrolmentDto>[] = [
    { key: 'student', header: 'Student', primary: true, cell: (r) => <span className="font-semibold">{r.studentName || `#${r.studentId}`}</span> },
    { key: 'email', header: 'Email', wide: true, cell: (r) => r.studentEmail ?? '—' },
    { key: 'status', header: 'Status', cell: (r) => <Chip tone={TONE[r.status]}>{r.status}</Chip> },
    {
      key: 'actions',
      header: 'Actions',
      wide: true,
      cell: (r) =>
        r.status === 'PENDING' ? (
          <div className="adm-actions">
            <Button disabled={action.busy} aria-label={`Accept ${r.studentName || r.studentId}`} onClick={() => void act(() => enrolmentReviewService.accept(classId, r.id), 'Accepted')}>
              Accept
            </Button>
            <Button variant="quiet" disabled={action.busy} aria-label={`Reject ${r.studentName || r.studentId}`} onClick={() => void act(() => enrolmentReviewService.reject(classId, r.id), 'Rejected')}>
              Reject
            </Button>
          </div>
        ) : null,
    },
  ];
  const roster: Column<{ id: number }>[] = [
    { key: 'teacher', header: 'Teacher', primary: true, cell: (t) => teacherName(t.id) },
    ...(canManageTeachers
      ? [
          {
            key: 'actions',
            header: 'Actions',
            cell: (t: { id: number }) => (
              <Button
                variant="quiet"
                aria-label={`Remove ${teacherName(t.id)}`}
                onClick={() => {
                  action.reset();
                  setRemoving(t.id);
                }}
              >
                Remove
              </Button>
            ),
          },
        ]
      : []),
  ];

  return (
    <>
      <PageHeader eyebrow="Class" title={cls.name} area="" />
      <Panel title="Details">
        <dl className="grid gap-3 sm:grid-cols-3">
          <div>
            <dt className="text-step--1 text-ink-soft">Subject</dt>
            <dd>{cls.subject || '—'}</dd>
          </div>
          <div>
            <dt className="text-step--1 text-ink-soft">Year group</dt>
            <dd>{cls.yearGroup || '—'}</dd>
          </div>
          <div>
            <dt className="text-step--1 text-ink-soft">Join code</dt>
            <dd className="flex flex-wrap items-center gap-2">
              <Chip tone="neutral">{cls.classCode}</Chip>
              <Button
                variant="secondary"
                aria-label="Copy join code"
                onClick={() => {
                  void navigator.clipboard?.writeText(cls.classCode);
                  toast.push({ tone: 'positive', title: 'Join code copied' });
                }}
              >
                Copy
              </Button>
            </dd>
          </div>
        </dl>
      </Panel>
      {!assigning && !enrolling && removing === null ? <ActionError>{action.error}</ActionError> : null}
      <Panel title="Teachers" aside={canManageTeachers ? <Button onClick={() => openSheet(setAssigning)}>Assign teacher</Button> : undefined}>
        {cls.teacherIds?.length ? (
          <DataTable caption="Teachers" columns={roster} rows={cls.teacherIds.map((id) => ({ id }))} rowKey={(t) => t.id} />
        ) : (
          <Empty title="No teachers on this class" />
        )}
      </Panel>
      <Panel title="Students and join requests" aside={<Button onClick={() => openSheet(setEnrolling)}>Enrol student</Button>}>
        {enrolments.length ? <DataTable caption="Students" columns={students} rows={enrolments} rowKey={(r) => r.id} /> : <Empty title="No students yet">Share the join code, or enrol a student directly.</Empty>}
      </Panel>

      <Sheet open={assigning} onClose={() => setAssigning(false)} title="Assign teacher">
        {available.length === 0 ? (
          <p>{teachers.length === 0 ? 'No teachers yet. Invite one from the Teachers page first.' : 'All your teachers are already on this class.'}</p>
        ) : (
          <form onSubmit={assign} noValidate className="flex flex-col gap-3" aria-label="Assign teacher">
            <SelectField
              label="Teacher"
              value={teacherId}
              onChange={(e) => setTeacherId(e.target.value)}
              options={[{ value: '', label: 'Select a teacher' }, ...available.map((t) => ({ value: String(t.id), label: `${t.name} (${t.email})` }))]}
            />
            <ActionError>{fieldError ?? action.error}</ActionError>
            <div className="adm-actions">
              <Button type="submit" loading={action.busy} loadingLabel="Saving">
                Assign
              </Button>
            </div>
          </form>
        )}
      </Sheet>
      <Sheet open={enrolling} onClose={() => setEnrolling(false)} title="Enrol student directly">
        <form onSubmit={enrol} noValidate className="flex flex-col gap-3" aria-label="Enrol student">
          <Input label="Student email" type="email" placeholder="student@example.com" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} error={fieldError} />
          <ActionError>{action.error}</ActionError>
          <div className="adm-actions">
            <Button type="submit" loading={action.busy} loadingLabel="Enrolling">
              Enrol
            </Button>
          </div>
        </form>
      </Sheet>
      <Sheet open={removing !== null} onClose={() => setRemoving(null)} title="Remove teacher">
        {removing !== null ? (
          <ConfirmPanel
            title={`Remove ${teacherName(removing)}?`}
            consequence={<p>They will no longer manage this class.</p>}
            confirmLabel="Remove teacher"
            danger
            busy={action.busy}
            error={action.error}
            onConfirm={() => void act(() => schoolClassService.removeTeacher(classId, removing), 'Teacher removed').then((ok) => ok && setRemoving(null))}
            onBack={() => setRemoving(null)}
          />
        ) : null}
      </Sheet>
    </>
  );
}
