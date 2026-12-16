'use client';

/** Users and Schools in the v2 admin shell. Same services and endpoints as the old pages; only the surface changes. */
import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { Button, Chip, Input, Sheet, useToast } from '@/ui/v2';
import { adminService } from '@/services/adminService';
import { schoolAdminService, type SchoolCreateRequest, type SchoolDto } from '@/services/schoolAdminService';
import { ApiError } from '@/services/apiErrors';
import type { AdminUserDto } from '@/types/admin';
import type { Page } from '@/types';
import { unwrapPage } from '@/utils/pagination';
import { ConfirmPanel, DataTable, Empty, ErrorBox, Loading, PageHeader, Pager, Panel, useLoad, type Column } from './kit';

const PAGE = 20;
const dateOnly = (iso: string) => (iso ? iso.slice(0, 10) : '–');
const errText = (e: unknown) => (e instanceof ApiError ? e.message : 'Something went wrong. Please try again.');

/* ---- users --------------------------------------------------------------------------------------------------- */

const userColumns: Column<AdminUserDto>[] = [
  { key: 'name', header: 'Name', primary: true, cell: (u) => <span className="font-semibold">{u.username}</span> },
  { key: 'email', header: 'Email', cell: (u) => u.email, wide: true },
  { key: 'role', header: 'Role', cell: (u) => (u.role === 'ADMIN' ? <Chip tone="accent" icon="settings">Admin</Chip> : <Chip tone="neutral" icon="user">Student</Chip>) },
  { key: 'status', header: 'Status', cell: (u) => (u.suspendedAt ? <Chip tone="pen">Suspended</Chip> : 'Active') },
  { key: 'attempts', header: 'Attempts', numeric: true, cell: (u) => u.totalAttempts },
  { key: 'bundles', header: 'Bundles', numeric: true, cell: (u) => u.totalBundlesPurchased },
  { key: 'created', header: 'Joined', cell: (u) => dateOnly(u.createdAt) },
  {
    key: 'open',
    header: 'Details',
    cell: (u) => (
      <Link href={`/admin/users/${u.id}`} className="v2-focus inline-flex min-h-[44px] min-w-[44px] items-center justify-center text-accent underline" aria-label={`Open ${u.username}`}>
        Open
      </Link>
    ),
  },
];

export function UsersScreen() {
  const [draft, setDraft] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const list = useLoad(async () => unwrapPage((await adminService.getUsers(search || undefined, page, PAGE)) as unknown as Page<AdminUserDto>), JSON.stringify([search, page]));
  const d = list.data;
  const onSearch = (e: FormEvent) => {
    e.preventDefault();
    setPage(0);
    setSearch(draft.trim());
  };
  return (
    <>
      <PageHeader eyebrow="People" title="Users" />
      <Panel title="Find a user">
        <form onSubmit={onSearch} className="flex flex-wrap items-end gap-3" role="search" aria-label="Find a user">
          <div className="min-w-[14rem] flex-1">
            <Input label="Name or email" type="search" value={draft} onChange={(e) => setDraft(e.target.value)} autoComplete="off" />
          </div>
          <Button type="submit">Search</Button>
          {search ? (
            <Button
              type="button"
              variant="quiet"
              onClick={() => {
                setDraft('');
                setSearch('');
                setPage(0);
              }}
            >
              Clear
            </Button>
          ) : null}
        </form>
      </Panel>
      <Panel title="All users">
        {list.error && !d ? <ErrorBox error={list.error} what="users" onRetry={list.reload} /> : null}
        {list.loading && !d ? <Loading what="users" /> : null}
        {d && d.items.length === 0 ? <Empty title="No users found">Try a different name or email.</Empty> : null}
        {d && d.items.length > 0 ? (
          <>
            <DataTable caption="Users" columns={userColumns} rows={d.items} rowKey={(u) => u.id} />
            <Pager page={page} totalPages={d.totalPages || Math.ceil(d.total / PAGE)} totalElements={d.total} onPage={setPage} noun="users" />
          </>
        ) : null}
        <p className="mt-3 text-step--1 text-ink-soft">Student work is not shown here.</p>
      </Panel>
    </>
  );
}

/* ---- schools ------------------------------------------------------------------------------------------------- */

const BLANK: SchoolCreateRequest = { name: '', country: '', contactEmail: '', adminName: '', adminEmail: '' };
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateSchool(v: SchoolCreateRequest): Partial<Record<keyof SchoolCreateRequest, string>> {
  const e: Partial<Record<keyof SchoolCreateRequest, string>> = {};
  if (!v.name.trim()) e.name = 'Give the school a name';
  if (!v.country.trim()) e.country = 'Enter a country code, for example LK';
  if (!EMAIL.test(v.contactEmail.trim())) e.contactEmail = 'Enter a valid email address';
  if (!v.adminName.trim()) e.adminName = 'Enter the first administrator\'s name';
  if (!EMAIL.test(v.adminEmail.trim())) e.adminEmail = 'Enter a valid email address';
  return e;
}

export function SchoolsScreen() {
  const [page, setPage] = useState(0);
  const list = useLoad(async () => unwrapPage(await schoolAdminService.list(page, PAGE)), String(page));
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState<SchoolCreateRequest>(BLANK);
  const [errors, setErrors] = useState<ReturnType<typeof validateSchool>>({});
  const [busy, setBusy] = useState(false);
  const [serverError, setServerError] = useState<string>();
  const [resend, setResend] = useState<SchoolDto | null>(null);
  const [resendError, setResendError] = useState<string>();
  const [switching, setSwitching] = useState<SchoolDto | null>(null);
  const [switchError, setSwitchError] = useState<string>();
  const toast = useToast();
  const d = list.data;

  const create = async (e: FormEvent) => {
    e.preventDefault();
    const v = validateSchool(form);
    setErrors(v);
    if (Object.keys(v).length) return;
    setBusy(true);
    setServerError(undefined);
    try {
      await schoolAdminService.create({ ...form, name: form.name.trim(), country: form.country.trim(), contactEmail: form.contactEmail.trim(), adminName: form.adminName.trim(), adminEmail: form.adminEmail.trim() });
      toast.push({ tone: 'positive', title: 'School created', body: 'The administrator will get an email to set their password.' });
      setCreating(false);
      setForm(BLANK);
      setPage(0);
      list.reload();
    } catch (err) {
      setServerError(errText(err));
    } finally {
      setBusy(false);
    }
  };
  const doResend = async () => {
    if (!resend) return;
    setBusy(true);
    setResendError(undefined);
    try {
      const r = await schoolAdminService.resendAdminInvite(resend.id);
      toast.push({ tone: 'positive', title: 'Invite sent again', body: r.emails.length ? r.emails.join(', ') : 'To the school administrator.' });
      setResend(null);
    } catch (err) {
      setResendError(errText(err));
    } finally {
      setBusy(false);
    }
  };
  const doSwitch = async (reason: string) => {
    if (!switching) return;
    const suspending = switching.status === 'ACTIVE';
    setBusy(true);
    setSwitchError(undefined);
    try {
      await (suspending ? schoolAdminService.suspend : schoolAdminService.reactivate)(switching.id, reason.trim() || 'No reason given');
      toast.push({ tone: 'positive', title: suspending ? 'School suspended' : 'School reactivated' });
      setSwitching(null);
      list.reload();
    } catch (err) {
      setSwitchError(errText(err));
    } finally {
      setBusy(false);
    }
  };
  const field = (k: keyof SchoolCreateRequest) => ({ value: form[k], error: errors[k], onChange: (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value })) });

  const columns: Column<SchoolDto>[] = [
    { key: 'name', header: 'School', primary: true, cell: (s) => <span className="font-semibold">{s.name}</span> },
    { key: 'country', header: 'Country', cell: (s) => s.country },
    { key: 'contact', header: 'Contact', cell: (s) => s.contactEmail, wide: true },
    { key: 'status', header: 'Status', cell: (s) => (s.status === 'ACTIVE' ? <Chip tone="positive">Active</Chip> : <Chip tone="neutral" icon="close">{s.status.charAt(0) + s.status.slice(1).toLowerCase()}</Chip>) },
    { key: 'plan', header: 'Plan', cell: (s) => s.planTier },
    {
      key: 'invite',
      header: 'Admin access',
      cell: (s) => (
        <Button
          variant="secondary"
          aria-label={`Resend invite for ${s.name}`}
          onClick={() => {
            setResendError(undefined);
            setResend(s);
          }}
        >
          Resend invite
        </Button>
      ),
    },
    {
      key: 'access',
      header: 'Access',
      cell: (s) => (
        <Button
          variant="quiet"
          aria-label={`${s.status === 'ACTIVE' ? 'Suspend' : 'Reactivate'} ${s.name}`}
          onClick={() => {
            setSwitchError(undefined);
            setSwitching(s);
          }}
        >
          {s.status === 'ACTIVE' ? 'Suspend' : 'Reactivate'}
        </Button>
      ),
    },
  ];

  return (
    <>
      <PageHeader eyebrow="People" title="Schools">
        <Button onClick={() => setCreating(true)}>Create school</Button>
      </PageHeader>
      <p className="max-w-prose text-ink-soft">Onboard a school and its first administrator. They get an email to set a password, then manage classes, teachers and papers.</p>
      <Panel title="All schools">
        {list.error && !d ? <ErrorBox error={list.error} what="schools" onRetry={list.reload} /> : null}
        {list.loading && !d ? <Loading what="schools" /> : null}
        {d && d.items.length === 0 ? <Empty title="No schools yet">Create the first one.</Empty> : null}
        {d && d.items.length > 0 ? (
          <>
            <DataTable caption="Schools" columns={columns} rows={d.items} rowKey={(s) => s.id} />
            <Pager page={page} totalPages={d.totalPages || Math.ceil(d.total / PAGE)} totalElements={d.total} onPage={setPage} noun="schools" />
          </>
        ) : null}
      </Panel>
      <Sheet open={creating} onClose={() => setCreating(false)} title="Create school">
        <form onSubmit={create} className="flex flex-col gap-3" noValidate aria-label="Create school">
          <Input label="School name" placeholder="Greenwood College" autoComplete="off" {...field('name')} />
          <Input label="Country" placeholder="LK" autoComplete="off" {...field('country')} />
          <Input label="School contact email" type="email" autoComplete="off" {...field('contactEmail')} />
          <Input label="First administrator, name" autoComplete="off" {...field('adminName')} />
          <Input label="First administrator, email" type="email" autoComplete="off" {...field('adminEmail')} />
          {serverError ? <p role="alert" className="font-semibold text-pen">{serverError}</p> : null}
          <div className="adm-actions">
            <Button type="submit" loading={busy} loadingLabel="Creating">
              Create school
            </Button>
            <Button type="button" variant="quiet" onClick={() => setCreating(false)}>
              Cancel
            </Button>
          </div>
        </form>
      </Sheet>
      <Sheet open={switching !== null} onClose={() => setSwitching(null)} title={switching?.status === 'ACTIVE' ? 'Suspend school' : 'Reactivate school'}>
        {switching ? (
          <ConfirmPanel
            title={`${switching.status === 'ACTIVE' ? 'Suspend' : 'Reactivate'} ${switching.name}?`}
            consequence={<p>{switching.status === 'ACTIVE' ? 'Its administrators, teachers and students are signed out and cannot sign in until you reactivate it. Nothing is deleted.' : 'Its administrators, teachers and students can sign in again.'}</p>}
            confirmLabel={switching.status === 'ACTIVE' ? 'Suspend school' : 'Reactivate school'}
            danger={switching.status === 'ACTIVE'}
            reasonMax={200}
            busy={busy}
            error={switchError}
            onConfirm={doSwitch}
            onBack={() => setSwitching(null)}
            backLabel="Cancel"
          />
        ) : null}
      </Sheet>
      <Sheet open={resend !== null} onClose={() => setResend(null)} title="Resend invite">
        {resend ? <ConfirmPanel title={`Resend the set-password link for ${resend.name}?`} consequence={<p>This sends a fresh one-time code to the school&apos;s administrator(s). Any earlier code stops working.</p>} confirmLabel="Resend invite" busy={busy} error={resendError} onConfirm={doResend} onBack={() => setResend(null)} backLabel="Cancel" /> : null}
      </Sheet>
    </>
  );
}
