'use client';

import { useState, type FormEvent } from 'react';
import { Button, Chip, Input, Sheet, useToast } from '@/ui/v2';
import { ActionError, DataTable, Empty, ErrorBox, Loading, PageHeader, Panel, useAction, useLoad, type Column } from '@/ui/admin/kit';
import { schoolInviteService } from '@/services/schoolService';
import type { SchoolInviteDto } from '@/types/school';

const linkOf = (token: string) => `${window.location.origin}/invite/accept?token=${token}`;

export default function SchoolTeachersPage() {
  const list = useLoad(() => schoolInviteService.list(), 'invites');
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string>();
  const [created, setCreated] = useState<SchoolInviteDto | null>(null);
  const action = useAction();
  const toast = useToast();

  const copy = (token: string) => {
    void navigator.clipboard?.writeText(linkOf(token));
    toast.push({ tone: 'positive', title: 'Invite link copied' });
  };
  const invite = async (e: FormEvent) => {
    e.preventDefault();
    const value = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      setEmailError('Enter a valid email address');
      return;
    }
    setEmailError(undefined);
    let made: SchoolInviteDto | undefined;
    if (await action.run(async () => (made = await schoolInviteService.create(value)), 'Teacher invited')) {
      setOpen(false);
      setEmail('');
      setCreated(made ?? null);
      list.reload();
    }
  };

  const columns: Column<SchoolInviteDto>[] = [
    { key: 'email', header: 'Email', primary: true, cell: (r) => <span className="font-semibold">{r.email}</span> },
    { key: 'role', header: 'Role', cell: (r) => r.role },
    { key: 'status', header: 'Status', cell: (r) => <Chip tone={r.status === 'ACCEPTED' ? 'positive' : r.status === 'EXPIRED' ? 'pen' : 'neutral'}>{r.status}</Chip> },
    { key: 'expires', header: 'Expires', cell: (r) => new Date(r.expiresAt).toLocaleDateString() },
    {
      key: 'link',
      header: 'Link',
      cell: (r) => (
        <Button variant="secondary" aria-label={`Copy invite link for ${r.email}`} onClick={() => copy(r.token)}>
          Copy link
        </Button>
      ),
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
      <p className="max-w-prose text-ink-soft">Invite teachers by email. They get a link to set a password and join your school.</p>
      <Panel title="Invites">
        {list.error && !list.data ? <ErrorBox error={list.error} what="invites" onRetry={list.reload} /> : null}
        {list.loading && !list.data ? <Loading what="invites" /> : null}
        {list.data && list.data.length === 0 ? <Empty title="No invites yet">Invite your first teacher.</Empty> : null}
        {list.data && list.data.length > 0 ? <DataTable caption="Teacher invites" columns={columns} rows={list.data} rowKey={(r) => r.id} /> : null}
      </Panel>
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
      <Sheet open={!!created} onClose={() => setCreated(null)} title="Invite created">
        {created ? (
          <div className="flex flex-col gap-3">
            <p>Share this link with {created.email}. It was also sent by email.</p>
            <p className="break-all rounded-t-sm bg-surface-sunken p-2 text-step--1">{linkOf(created.token)}</p>
            <div className="adm-actions">
              <Button onClick={() => copy(created.token)}>Copy link</Button>
            </div>
          </div>
        ) : null}
      </Sheet>
    </>
  );
}
