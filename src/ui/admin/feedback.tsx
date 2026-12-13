'use client';

/** Reviews and student suggestions in the v2 admin shell. Same service as the old page; every state change confirms first. */
import { useState } from 'react';
import { Button, Card, Chip, SegmentedControl, Sheet, useToast } from '@/ui/v2';
import type { ChipTone } from '@/ui/v2/Chip';
import type { IconName } from '@/ui/v2/icons';
import { adminFeedbackService, type ImprovementStatus, type ReviewStatus } from '@/services/adminFeedbackService';
import type { ReviewDto } from '@/services/reviewService';
import type { ImprovementDto } from '@/services/improvementService';
import { ApiError } from '@/services/apiErrors';
import { ConfirmPanel, DataTable, Empty, ErrorBox, Loading, PageHeader, Pager, Panel, SelectField, TextAreaField, useLoad, type Column } from './kit';

const SIZE = 10;
const errText = (e: unknown) => (e instanceof ApiError ? e.message : 'Something went wrong. Please try again.');
const day = (iso?: string) => (iso ? iso.slice(0, 10) : '–');

interface View {
  label: string;
  tone: ChipTone;
  icon: IconName;
}
export const REVIEW_VIEW: Record<ReviewStatus, View> = {
  PENDING: { label: 'Needs review', tone: 'review', icon: 'wave' },
  APPROVED: { label: 'Approved', tone: 'positive', icon: 'tick' },
  REJECTED: { label: 'Rejected', tone: 'pen', icon: 'cross' },
};
export const IMPROVEMENT_VIEW: Record<ImprovementStatus, View> = {
  PENDING: { label: 'New', tone: 'review', icon: 'wave' },
  UNDER_REVIEW: { label: 'Under review', tone: 'accent', icon: 'settings' },
  IMPLEMENTED: { label: 'Done', tone: 'positive', icon: 'tick' },
  REJECTED: { label: 'Declined', tone: 'pen', icon: 'cross' },
};
const ViewChip = ({ v }: { v: View }) => (
  <Chip tone={v.tone} icon={v.icon}>
    <span data-status={v.label}>{v.label}</span>
  </Chip>
);
const stars = (n: number) => `${n} of 5`;
const clip = (t: string, n = 90) => (t.length > n ? `${t.slice(0, n).trimEnd()}…` : t);

type Tab = 'reviews' | 'ideas';

export function FeedbackScreen() {
  const [tab, setTab] = useState<Tab>('reviews');
  const stats = useLoad(() => adminFeedbackService.getStats(), 'stats');
  const s = stats.data;
  return (
    <>
      <PageHeader eyebrow="Operations" title="Reviews and feedback" />
      <div className="adm-kpis" role="group" aria-label="Feedback totals">
        <Card className="adm-kpi">
          <small className="text-ink-soft">Reviews waiting</small>
          <b>{s ? s.pendingReviews : '–'}</b>
          <small className="text-ink-faint">{s ? `${s.totalReviews} in total` : ''}</small>
        </Card>
        <Card className="adm-kpi">
          <small className="text-ink-soft">Approved</small>
          <b>{s ? s.approvedReviews : '–'}</b>
          <small className="text-ink-faint">{s ? `${s.rejectedReviews} rejected` : ''}</small>
        </Card>
        <Card className="adm-kpi">
          <small className="text-ink-soft">New suggestions</small>
          <b>{s ? s.pendingImprovements : '–'}</b>
          <small className="text-ink-faint">{s ? `${s.totalImprovements} in total` : ''}</small>
        </Card>
      </div>
      <SegmentedControl<Tab>
        label="Feedback type"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'reviews', label: 'Reviews' },
          { value: 'ideas', label: 'Suggestions' },
        ]}
      />
      {tab === 'reviews' ? <ReviewsPane onChanged={stats.reload} /> : <IdeasPane onChanged={stats.reload} />}
    </>
  );
}

function ReviewsPane({ onChanged }: { onChanged: () => void }) {
  const [status, setStatus] = useState<ReviewStatus | ''>('');
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState<ReviewDto | null>(null);
  const [confirm, setConfirm] = useState<'approve' | 'reject' | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const toast = useToast();
  const list = useLoad(() => adminFeedbackService.getAllReviews(status || undefined, page, SIZE), JSON.stringify([status, page]));
  const d = list.data;

  const close = () => {
    setOpen(null);
    setConfirm(null);
    setError(undefined);
  };
  const decide = async (kind: 'approve' | 'reject') => {
    if (!open) return;
    setBusy(true);
    setError(undefined);
    try {
      if (kind === 'approve') await adminFeedbackService.approveReview(open.id);
      else await adminFeedbackService.rejectReview(open.id);
      toast.push({ tone: 'positive', title: kind === 'approve' ? 'Review approved' : 'Review rejected' });
      close();
      list.reload();
      onChanged();
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  };

  const columns: Column<ReviewDto>[] = [
    { key: 'user', header: 'Student', primary: true, cell: (r) => <span className="font-semibold">{r.userName}</span> },
    { key: 'rating', header: 'Rating', cell: (r) => stars(r.rating) },
    { key: 'text', header: 'Review', wide: true, cell: (r) => clip(r.reviewText) },
    { key: 'status', header: 'Status', cell: (r) => <ViewChip v={REVIEW_VIEW[r.status]} /> },
    { key: 'date', header: 'Sent', cell: (r) => day(r.createdAt) },
    {
      key: 'open',
      header: 'Open',
      cell: (r) => (
        <Button variant="secondary" aria-label={`Open review by ${r.userName}`} onClick={() => setOpen(r)}>
          Open
        </Button>
      ),
    },
  ];

  return (
    <Panel title="Reviews" aside={<div className="w-44"><SelectField label="Status" value={status} onChange={(e) => { setStatus(e.target.value as ReviewStatus | ''); setPage(0); }} options={[{ value: '', label: 'All' }, { value: 'PENDING', label: 'Needs review' }, { value: 'APPROVED', label: 'Approved' }, { value: 'REJECTED', label: 'Rejected' }]} /></div>}>
      {list.error && !d ? <ErrorBox error={list.error} what="reviews" onRetry={list.reload} /> : null}
      {list.loading && !d ? <Loading what="reviews" /> : null}
      {d && d.content.length === 0 ? <Empty title="No reviews here" /> : null}
      {d && d.content.length > 0 ? (
        <>
          <DataTable caption="Reviews" columns={columns} rows={d.content} rowKey={(r) => r.id} />
          <Pager page={page} totalPages={d.totalPages} totalElements={d.totalElements} onPage={setPage} noun="reviews" />
        </>
      ) : null}
      <Sheet open={open !== null} onClose={close} title="Review">
        {open && !confirm ? (
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <ViewChip v={REVIEW_VIEW[open.status]} />
              <span className="text-ink-soft">{stars(open.rating)} from {open.userName}, {day(open.createdAt)}</span>
            </div>
            <blockquote className="whitespace-pre-wrap break-words rounded-t-md border border-line bg-surface-sunken p-3">{open.reviewText}</blockquote>
            {open.status === 'PENDING' ? (
              <div className="adm-actions">
                <Button onClick={() => setConfirm('approve')}>Approve…</Button>
                <Button variant="danger" onClick={() => setConfirm('reject')}>
                  Reject…
                </Button>
              </div>
            ) : (
              <p className="text-ink-soft">Decided {day(open.reviewedAt)}.</p>
            )}
          </div>
        ) : null}
        {open && confirm ? (
          <ConfirmPanel
            title={confirm === 'approve' ? 'Approve this review?' : 'Reject this review?'}
            consequence={<p>{confirm === 'approve' ? 'It becomes visible to the public on the site.' : 'It will not be shown on the site. The student is not told.'}</p>}
            confirmLabel={confirm === 'approve' ? 'Approve review' : 'Reject review'}
            danger={confirm === 'reject'}
            busy={busy}
            error={error}
            onConfirm={() => decide(confirm)}
            onBack={() => {
              setError(undefined);
              setConfirm(null);
            }}
          />
        ) : null}
      </Sheet>
    </Panel>
  );
}

const IDEA_OPTIONS = (Object.keys(IMPROVEMENT_VIEW) as ImprovementStatus[]).map((k) => ({ value: k, label: IMPROVEMENT_VIEW[k].label }));

function IdeasPane({ onChanged }: { onChanged: () => void }) {
  const [status, setStatus] = useState<ImprovementStatus | ''>('');
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState<ImprovementDto | null>(null);
  const [next, setNext] = useState<ImprovementStatus>('PENDING');
  const [notes, setNotes] = useState('');
  const [mode, setMode] = useState<'edit' | 'delete'>('edit');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const toast = useToast();
  const list = useLoad(() => adminFeedbackService.getAllImprovements(status || undefined, page, SIZE), JSON.stringify([status, page]));
  const d = list.data;

  const openIdea = (i: ImprovementDto) => {
    setOpen(i);
    setNext(i.status);
    setNotes(i.adminNotes ?? '');
    setMode('edit');
    setError(undefined);
  };
  const run = async (fn: () => Promise<unknown>, done: string) => {
    setBusy(true);
    setError(undefined);
    try {
      await fn();
      toast.push({ tone: 'positive', title: done });
      setOpen(null);
      list.reload();
      onChanged();
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  };

  const columns: Column<ImprovementDto>[] = [
    { key: 'user', header: 'Student', primary: true, cell: (i) => <span className="font-semibold">{i.userName}</span> },
    { key: 'text', header: 'Suggestion', wide: true, cell: (i) => clip(i.improvementText) },
    { key: 'status', header: 'Status', cell: (i) => <ViewChip v={IMPROVEMENT_VIEW[i.status]} /> },
    { key: 'date', header: 'Sent', cell: (i) => day(i.createdAt) },
    {
      key: 'open',
      header: 'Open',
      cell: (i) => (
        <Button variant="secondary" aria-label={`Open suggestion by ${i.userName}`} onClick={() => openIdea(i)}>
          Open
        </Button>
      ),
    },
  ];

  return (
    <Panel title="Suggestions" aside={<div className="w-44"><SelectField label="Status" value={status} onChange={(e) => { setStatus(e.target.value as ImprovementStatus | ''); setPage(0); }} options={[{ value: '', label: 'All' }, ...IDEA_OPTIONS]} /></div>}>
      {list.error && !d ? <ErrorBox error={list.error} what="suggestions" onRetry={list.reload} /> : null}
      {list.loading && !d ? <Loading what="suggestions" /> : null}
      {d && d.content.length === 0 ? <Empty title="No suggestions here" /> : null}
      {d && d.content.length > 0 ? (
        <>
          <DataTable caption="Suggestions" columns={columns} rows={d.content} rowKey={(i) => i.id} />
          <Pager page={page} totalPages={d.totalPages} totalElements={d.totalElements} onPage={setPage} noun="suggestions" />
        </>
      ) : null}
      <Sheet open={open !== null} onClose={() => setOpen(null)} title="Suggestion">
        {open && mode === 'edit' ? (
          <div className="flex flex-col gap-3">
            <p className="text-ink-soft">From {open.userName}, {day(open.createdAt)}</p>
            <blockquote className="whitespace-pre-wrap break-words rounded-t-md border border-line bg-surface-sunken p-3">{open.improvementText}</blockquote>
            {open.issueDescription ? <p className="whitespace-pre-wrap break-words text-ink-soft">{open.issueDescription}</p> : null}
            <SelectField label="Status" value={next} onChange={(e) => setNext(e.target.value as ImprovementStatus)} options={IDEA_OPTIONS} />
            <TextAreaField label="Note for the team" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={1000} />
            {error ? <p role="alert" className="font-semibold text-pen">{error}</p> : null}
            <div className="adm-actions">
              <Button loading={busy} loadingLabel="Saving" onClick={() => run(() => adminFeedbackService.updateImprovementStatus(open.id, next, notes.trim() || undefined), 'Suggestion updated')}>
                Save
              </Button>
              <Button variant="danger" onClick={() => setMode('delete')}>
                Delete…
              </Button>
            </div>
          </div>
        ) : null}
        {open && mode === 'delete' ? (
          <ConfirmPanel title="Delete this suggestion?" consequence={<p>It is removed for good. This cannot be undone.</p>} confirmLabel="Delete suggestion" danger busy={busy} error={error} onConfirm={() => run(() => adminFeedbackService.deleteImprovement(open.id), 'Suggestion deleted')} onBack={() => setMode('edit')} />
        ) : null}
      </Sheet>
    </Panel>
  );
}
