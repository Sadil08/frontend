'use client';

import { useState, type FormEvent } from 'react';
import { Button, Chip, Input, Sheet } from '@/ui/v2';
import { ActionError, ConfirmPanel, DataTable, Empty, ErrorBox, Loading, PageHeader, Panel, useAction, useLoad, type Column } from '@/ui/admin/kit';
import { schoolInviteService, schoolTeacherService } from '@/services/schoolService';
import type { SchoolInviteDto, SchoolTeacherDto } from '@/types/school';

export default function SchoolTeachersPage() {
  const list = useLoad(() => schoolInviteService.list(), 'invites');
  const staff = useLoad(() => schoolTeacherService.list(), 'teachers');
  const [leaving, setLeaving] = useState<SchoolTeacherDto | null>(null);
  const removal = useAction();
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string>();
  const action = useAction();
  const invite = async (e: FormEvent) => {
    e.preventDefault();
    const value = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      setEmailError('Enter a valid email address');
      return;
    }
    setEmailError(undefined);
    if (await action.run(() => schoolInviteService.create(value), 'Invitation emailed')) {
      setOpen(false);
      setEmail('');
      list.reload();
    }
  };
  const act = async (fn: () => Promise<unknown>, done: string) => {
    if (await action.run(fn, done)) list.reload();
  };

  const remove = async () => {
    if (leaving && (await removal.run(() => schoolTeacherService.remove(leaving.id), 'Teacher removed'))) {
      setLeaving(null);
      staff.reload();
    }
  };
  const teacherColumns: Column<SchoolTeacherDto>[] = [
    { key: 'name', header: 'Name', primary: true, cell: (t) => <span className="font-semibold">{t.name}</span> },
    { key: 'email', header: 'Email', wide: true, cell: (t) => t.email },
    {
      key: 'remove',
      header: 'Actions',
      cell: (t) => (
        <Button
          variant="quiet"
          aria-label={`Remove ${t.name}`}
          onClick={() => {
            removal.reset();
            setLeaving(t);
          }}
        >
          Remove
        </Button>
      ),
    },
  ];

  const columns: Column<SchoolInviteDto>[] = [
    { key: 'email', header: 'Email', primary: true, cell: (r) => <span className="font-semibold">{r.email}</span> },
    { key: 'role', header: 'Role', cell: (r) => r.role },
    { key: 'status', header: 'Status', cell: (r) => <Chip tone={r.status === 'ACCEPTED' ? 'positive' : r.status === 'EXPIRED' ? 'pen' : 'neutral'}>{r.status}</Chip> },
    { key: 'expires', header: 'Expires', cell: (r) => new Date(r.expiresAt).toLocaleDateString() },
    {
      key: 'actions',
      header: 'Actions',
      wide: true,
      cell: (r) =>
        r.status === 'PENDING' || r.status === 'EXPIRED' ? (
          <div className="adm-actions">
            <Button variant="secondary" disabled={action.busy} aria-label={`Send again to ${r.email}`} onClick={() => void act(() => schoolInviteService.resend(r.id), 'Invitation emailed again')}>
              Send again
            </Button>
            <Button variant="quiet" disabled={action.busy} aria-label={`Withdraw invitation to ${r.email}`} onClick={() => void act(() => schoolInviteService.revoke(r.id), 'Invitation withdrawn')}>
              Withdraw
            </Button>
          </div>
        ) : null,
    },
  ];

  return (
    <>
      <PageHeader eyebrow="School" title="Teachers" area="">
        <Button
          onClick={() => {
            action.reset();
            setOpen(true);
          }}
        >
          Invite teacher
        </Button>
      </PageHeader>
      <p className="max-w-prose text-ink-soft">Invite teachers by email. We email them a link to set a password and join your school. Only they receive it.</p>
      <Panel title="In your school">
        {staff.error && !staff.data ? <ErrorBox error={staff.error} what="teachers" onRetry={staff.reload} /> : null}
        {staff.loading && !staff.data ? <Loading what="teachers" /> : null}
        {staff.data && staff.data.length === 0 ? <Empty title="No teachers yet">They appear here once they accept their invite.</Empty> : null}
        {staff.data && staff.data.length > 0 ? <DataTable caption="Teachers" columns={teacherColumns} rows={staff.data} rowKey={(t) => t.id} /> : null}
      </Panel>
      <Panel title="Invites">
        {!open ? <ActionError>{action.error}</ActionError> : null}
        {list.error && !list.data ? <ErrorBox error={list.error} what="invites" onRetry={list.reload} /> : null}
        {list.loading && !list.data ? <Loading what="invites" /> : null}
        {list.data && list.data.length === 0 ? <Empty title="No invites yet">Invite your first teacher.</Empty> : null}
        {list.data && list.data.length > 0 ? <DataTable caption="Teacher invites" columns={columns} rows={list.data} rowKey={(r) => r.id} /> : null}
      </Panel>
      <Sheet open={leaving !== null} onClose={() => setLeaving(null)} title="Remove teacher">
        {leaving ? (
          <ConfirmPanel
            title={`Remove ${leaving.name} from your school?`}
            consequence={<p>They lose their classes and are signed out at once. Classes, papers and marks stay. To bring them back, invite them again.</p>}
            confirmLabel="Remove teacher"
            danger
            busy={removal.busy}
            error={removal.error}
            onConfirm={() => void remove()}
            onBack={() => setLeaving(null)}
            backLabel="Cancel"
          />
        ) : null}
      </Sheet>
      <Sheet open={open} onClose={() => setOpen(false)} title="Invite teacher">
        <form onSubmit={invite} noValidate className="flex flex-col gap-3" aria-label="Invite teacher">
          <Input label="Teacher email" type="email" placeholder="teacher@school.edu" autoComplete="off" value={email} error={emailError} onChange={(e) => setEmail(e.target.value)} />
          <ActionError>{action.error}</ActionError>
          <div className="adm-actions">
            <Button type="submit" loading={action.busy} loadingLabel="Sending">
              Send invite
            </Button>
          </div>
        </form>
      </Sheet>
    </>
  );
}
