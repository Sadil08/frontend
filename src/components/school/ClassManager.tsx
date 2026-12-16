'use client';

import { useState, type FormEvent } from 'react';
import { Button, Chip, Input, Sheet, useToast } from '@/ui/v2';
import { ActionError, ConfirmPanel, DataTable, Empty, ErrorBox, Loading, PageHeader, Panel, SelectField, useAction, useLoad, type Column } from '@/ui/admin/kit';
import { enrolmentReviewService, schoolClassService, schoolStudentService, schoolTeacherService } from '@/services/schoolService';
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
    const invitations = await enrolmentReviewService.invitations(classId).catch(() => []);
    return { cls, enrolments, teachers, invitations };
  }, `class-${classId}`);
  const action = useAction();
  const toast = useToast();
  const [assigning, setAssigning] = useState(false);
  const [teacherId, setTeacherId] = useState('');
  const [enrolling, setEnrolling] = useState(false);
  const [email, setEmail] = useState('');
  const [fieldError, setFieldError] = useState<string>();
  const [removing, setRemoving] = useState<number | null>(null);
  const [recoding, setRecoding] = useState(false);
  const [leaving, setLeaving] = useState<SchoolEnrolmentDto | null>(null);

  const d = data.data;
  if (!d) {
    return data.error ? <ErrorBox error={data.error} what="this class" onRetry={data.reload} /> : <Loading what="this class" />;
  }
  const { cls, enrolments, teachers, invitations } = d;
  const teacherName = (id: number) => {
    const t = teachers.find((x) => x.id === id);
    return t ? `${t.name} (${t.email})` : `User #${id}`;
  };
  const assigned = new Set(cls.teacherIds ?? []);
  const available = teachers.filter((t) => !assigned.has(t.id));

  const act = async (fn: () => Promise<unknown>, done: string | (() => string)) => {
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
    let sent = false;
    const add = async () => {
      sent = (await enrolmentReviewService.directEnrol(classId, email.trim())).result === 'INVITED';
    };
    if (await act(add, () => (sent ? 'Invitation sent' : 'Student added'))) {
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
        ) : r.status === 'ACTIVE' && canManageTeachers ? (
          <Button
            variant="quiet"
            aria-label={`Remove ${r.studentName || r.studentId} from school`}
            onClick={() => {
              action.reset();
              setLeaving(r);
            }}
          >
            Remove from school
          </Button>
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
              <Button variant="quiet" aria-label="New join code" onClick={() => openSheet(setRecoding)}>
                New code
              </Button>
            </dd>
          </div>
        </dl>
      </Panel>
      {!assigning && !enrolling && !recoding && removing === null && leaving === null ? <ActionError>{action.error}</ActionError> : null}
      <Panel title="Teachers" aside={canManageTeachers ? <Button onClick={() => openSheet(setAssigning)}>Assign teacher</Button> : undefined}>
        {cls.teacherIds?.length ? (
          <DataTable caption="Teachers" columns={roster} rows={cls.teacherIds.map((id) => ({ id }))} rowKey={(t) => t.id} />
        ) : (
          <Empty title="No teachers on this class" />
        )}
      </Panel>
      <Panel title="Students and join requests" aside={<Button onClick={() => openSheet(setEnrolling)}>Add student</Button>}>
        {enrolments.length ? <DataTable caption="Students" columns={students} rows={enrolments} rowKey={(r) => r.id} /> : <Empty title="No students yet">Share the join code, or add a student by email.</Empty>}
      </Panel>
      {invitations.length ? (
        <Panel title="Invitations waiting">
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {invitations.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center justify-between gap-2">
                <span className="min-w-0 [overflow-wrap:anywhere]">{i.email}</span>
                <Button variant="quiet" disabled={action.busy} aria-label={`Cancel invitation to ${i.email}`} onClick={() => void act(() => enrolmentReviewService.cancelInvitation(classId, i.id), 'Invitation cancelled')}>
                  Cancel
                </Button>
              </li>
            ))}
          </ul>
        </Panel>
      ) : null}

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
      <Sheet open={enrolling} onClose={() => setEnrolling(false)} title="Add a student">
        <form onSubmit={enrol} noValidate className="flex flex-col gap-3" aria-label="Add student">
          <p className="m-0 text-step-0 text-ink-soft">A student of your school is added at once. Anyone else gets an invitation and joins only if they accept it.</p>
          <Input label="Student email" type="email" placeholder="student@example.com" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} error={fieldError} />
          <ActionError>{action.error}</ActionError>
          <div className="adm-actions">
            <Button type="submit" loading={action.busy} loadingLabel="Adding">
              Add
            </Button>
          </div>
        </form>
      </Sheet>
      <Sheet open={leaving !== null} onClose={() => setLeaving(null)} title="Remove student">
        {leaving !== null ? (
          <ConfirmPanel
            title={`Remove ${leaving.studentName || leaving.studentId} from the school?`}
            consequence={<p>They leave every class in your school. Their work stays with the school.</p>}
            confirmLabel="Remove from school"
            danger
            busy={action.busy}
            error={action.error}
            onConfirm={() => void act(() => schoolStudentService.remove(leaving.studentId), 'Student removed').then((ok) => ok && setLeaving(null))}
            onBack={() => setLeaving(null)}
          />
        ) : null}
      </Sheet>
      <Sheet open={recoding} onClose={() => setRecoding(false)} title="New join code">
        {recoding ? (
          <ConfirmPanel
            title="Replace the join code?"
            consequence={<p>The old code stops working at once. Students already in the class are not affected.</p>}
            confirmLabel="Replace code"
            busy={action.busy}
            error={action.error}
            onConfirm={() => void act(() => schoolClassService.newCode(classId), 'Join code replaced').then((ok) => ok && setRecoding(false))}
            onBack={() => setRecoding(false)}
          />
        ) : null}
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
