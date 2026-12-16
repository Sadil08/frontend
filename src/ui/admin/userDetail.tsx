'use client';

/** One user: their details, the bundles they can open (grant and revoke) and their attempt limits per paper. */
import { useState, type FormEvent } from 'react';
import { Button, ButtonLink, Chip, Input, Sheet } from '@/ui/v2';
import { adminService } from '@/services/adminService';
import type { AdminBundleDto, UserAttemptInfoDto, UserBundleAccessDto } from '@/types/admin';
import { ActionError, ConfirmPanel, DataTable, Empty, ErrorBox, Loading, PageHeader, Panel, SelectField, TextAreaField, useAction, useLoad, type Column } from './kit';

type Open = { kind: 'grant' } | { kind: 'revoke'; access: UserBundleAccessDto } | { kind: 'limit'; attempt: UserAttemptInfoDto } | null;

export function UserDetailScreen({ userId }: { userId: number }) {
  const data = useLoad(async () => {
    const [user, bundles, attempts, all] = await Promise.all([
      adminService.getUser(userId),
      adminService.getUserBundles(userId),
      adminService.getUserAttempts(userId),
      adminService.getBundles(),
    ]);
    return { user, bundles, attempts, all };
  }, `user-${userId}`);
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
  const back = (
    <ButtonLink href="/admin/users" variant="secondary">
      Back to users
    </ButtonLink>
  );

  const d = data.data;
  if (!d) {
    return (
      <>
        <PageHeader eyebrow="People" title="User">
          {back}
        </PageHeader>
        {data.error ? <ErrorBox error={data.error} what="this user" onRetry={data.reload} /> : <Loading what="this user" />}
      </>
    );
  }
  const { user, bundles, attempts, all } = d;

  const access: Column<UserBundleAccessDto>[] = [
    { key: 'name', header: 'Bundle', primary: true, cell: (a) => <span className="font-semibold">{a.bundleName}</span> },
    { key: 'at', header: 'Got it on', cell: (a) => new Date(a.purchasedAt).toLocaleString() },
    { key: 'source', header: 'Source', cell: (a) => <Chip tone={a.grantedByAdmin ? 'caution' : 'positive'}>{a.grantedByAdmin ? 'Admin grant' : 'Purchase'}</Chip> },
    { key: 'reason', header: 'Grant reason', wide: true, cell: (a) => a.grantReason || '—' },
    {
      key: 'actions',
      header: 'Actions',
      cell: (a) => (
        <Button variant="quiet" aria-label={`Revoke ${a.bundleName}`} onClick={() => show({ kind: 'revoke', access: a })}>
          Revoke
        </Button>
      ),
    },
  ];
  const limits: Column<UserAttemptInfoDto>[] = [
    { key: 'paper', header: 'Paper', primary: true, cell: (a) => <span className="font-semibold">{a.paperName}</span> },
    { key: 'made', header: 'Attempts made', numeric: true, cell: (a) => a.attemptsMade },
    { key: 'max', header: 'Allowed', numeric: true, cell: (a) => a.maxFreeAttempts },
    { key: 'left', header: 'Remaining', numeric: true, cell: (a) => <Chip tone={a.remainingAttempts > 0 ? 'positive' : 'pen'}>{a.remainingAttempts}</Chip> },
    {
      key: 'actions',
      header: 'Actions',
      cell: (a) => (
        <Button variant="secondary" aria-label={`Change limit for ${a.paperName}`} onClick={() => show({ kind: 'limit', attempt: a })}>
          Change limit
        </Button>
      ),
    },
  ];
  const facts: [string, string | number][] = [
    ['ID', user.id],
    ['Username', user.username],
    ['Email', user.email],
    ['Role', user.role],
    ['Bundles', user.totalBundlesPurchased],
    ['Attempts', user.totalAttempts],
    ['Joined', new Date(user.createdAt).toLocaleString()],
  ];

  return (
    <>
      <PageHeader eyebrow="People" title={user.username || user.email}>
        {back}
      </PageHeader>
      <Panel title="Details">
        <dl className="grid gap-3 sm:grid-cols-3">
          {facts.map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="text-step--1 text-ink-soft">{label}</dt>
              <dd className="break-words">{value}</dd>
            </div>
          ))}
        </dl>
      </Panel>
      <Panel title="Bundle access" aside={<Button onClick={() => show({ kind: 'grant' })}>Grant access</Button>}>
        {bundles.length ? <DataTable caption="Bundle access" columns={access} rows={bundles} rowKey={(a) => a.accessId} /> : <Empty title="No bundles" />}
      </Panel>
      <Panel title="Attempts by paper">
        {attempts.length ? <DataTable caption="Attempts by paper" columns={limits} rows={attempts} rowKey={(a) => a.paperId} /> : <Empty title="No attempts yet" />}
      </Panel>

      <Sheet open={open?.kind === 'grant'} onClose={close} title="Grant bundle access">
        {open?.kind === 'grant' ? (
          <Grant
            bundles={all.filter((b) => !bundles.some((a) => a.bundleId === b.id))}
            busy={action.busy}
            error={action.error}
            onGrant={(bundleId, reason) => void act(() => adminService.grantBundleAccess(userId, { userId, bundleId, reason }), 'Access granted')}
          />
        ) : null}
      </Sheet>
      <Sheet open={open?.kind === 'revoke'} onClose={close} title="Revoke access">
        {open?.kind === 'revoke' ? (
          <ConfirmPanel
            title={`Revoke ${open.access.bundleName}?`}
            consequence={<p>The user loses access to this bundle.</p>}
            confirmLabel="Revoke access"
            danger
            busy={action.busy}
            error={action.error}
            onConfirm={() => void act(() => adminService.revokeBundleAccess(userId, open.access.bundleId), 'Access revoked')}
            onBack={close}
          />
        ) : null}
      </Sheet>
      <Sheet open={open?.kind === 'limit'} onClose={close} title="Change attempt limit">
        {open?.kind === 'limit' ? (
          <Limit
            attempt={open.attempt}
            busy={action.busy}
            error={action.error}
            onSave={(maxFreeAttempts) => void act(() => adminService.updateAttemptLimit(userId, open.attempt.paperId, { userId, paperId: open.attempt.paperId, maxFreeAttempts }), 'Limit updated')}
          />
        ) : null}
      </Sheet>
    </>
  );
}

function Grant({ bundles, busy, error, onGrant }: { bundles: AdminBundleDto[]; busy: boolean; error?: string; onGrant: (bundleId: number, reason: string) => void }) {
  const [bundleId, setBundleId] = useState('');
  const [reason, setReason] = useState('');
  const [problem, setProblem] = useState<string>();
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const bad = !bundleId ? 'Choose a bundle' : !reason.trim() ? 'Give a reason' : undefined;
    setProblem(bad);
    if (!bad) onGrant(Number(bundleId), reason.trim());
  };
  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3" aria-label="Grant bundle access">
      <SelectField label="Bundle" value={bundleId} onChange={(e) => setBundleId(e.target.value)} options={[{ value: '', label: 'Choose a bundle' }, ...bundles.map((b) => ({ value: String(b.id), label: `${b.name} ($${b.price})` }))]} />
      <TextAreaField label="Reason" hint="For example: scholarship, top performer" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} />
      <ActionError>{problem ?? error}</ActionError>
      <div className="adm-actions">
        <Button type="submit" loading={busy} loadingLabel="Saving">
          Grant
        </Button>
      </div>
    </form>
  );
}

function Limit({ attempt, busy, error, onSave }: { attempt: UserAttemptInfoDto; busy: boolean; error?: string; onSave: (max: number) => void }) {
  const [value, setValue] = useState(String(attempt.maxFreeAttempts));
  const [problem, setProblem] = useState<string>();
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const n = Number(value);
    const bad = value.trim() === '' || !Number.isInteger(n) || n < 0 ? 'Enter a whole number, 0 or more' : undefined;
    setProblem(bad);
    if (!bad) onSave(n);
  };
  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3" aria-label="Change attempt limit">
      <p>
        {attempt.paperName}: {attempt.attemptsMade} of {attempt.maxFreeAttempts} attempts used.
      </p>
      <Input label="New maximum attempts" type="number" min={0} value={value} onChange={(e) => setValue(e.target.value)} />
      <ActionError>{problem ?? error}</ActionError>
      <div className="adm-actions">
        <Button type="submit" loading={busy} loadingLabel="Saving">
          Save
        </Button>
      </div>
    </form>
  );
}
