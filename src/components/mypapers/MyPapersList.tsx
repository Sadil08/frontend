'use client';

import { useState } from 'react';
import Link from 'next/link';
import { myPaperService } from '@/services/myPaperService';
import { MyPaperSummary } from '@/types/marking';
import StatusChip from './StatusChip';
import { jobLinkFor } from './jobLink';
import { useLoad } from './useLoad';
import { ui } from './ui';
import { serverDate } from '@/utils/serverTime';

export default function MyPapersList() {
  const { data, loading, error, reload, setData } = useLoad<MyPaperSummary[]>(() => myPaperService.list().then((l) => l.filter((p) => !p.bundlePaper)));
  const [confirming, setConfirming] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const remove = async (id: string) => {
    setDeleting(id);
    setDeleteError(null);
    try {
      await myPaperService.remove(id);
      setData((data ?? []).filter((p) => p.id !== id));
      setConfirming(null);
    } catch (e) {
      setDeleteError((e as Error).message);
    } finally {
      setDeleting(null);
    }
  };

  if (loading) return <p className={ui.muted} role="status">Loading your papers...</p>;
  if (error) {
    return (
      <div className={ui.alertError} role="alert">
        {error} <button type="button" className={ui.btnLink} onClick={reload}>Try again</button>
      </div>
    );
  }
  if (!data || data.length === 0) {
    return (
      <div className={`${ui.card} text-center`} data-testid="empty">
        <p className={ui.h2}>No papers yet</p>
        <p className={`${ui.muted} mt-t-2xs`}>Upload a past paper and get it marked.</p>
        <Link href="/my-papers/new" className={`${ui.btnPrimary} mt-t-sm`}>Upload a paper</Link>
      </div>
    );
  }
  return (
    <>
      {deleteError && <p className={`${ui.alertError} mb-t-sm`} role="alert">{deleteError}</p>}
      <ul className="space-y-t-sm">
        {data.map((p) => {
          const job = jobLinkFor(p);
          const inMarking = p.status === 'MARKING';
          return (
          <li key={p.id} className={ui.card}>
            <div className="flex flex-wrap items-start justify-between gap-t-xs">
              <div className="min-w-0">
                <Link href={`/my-papers/${p.id}`} className={`${ui.btnLink} text-step-1 font-semibold no-underline`}>{p.title}</Link>
                <p className={ui.muted}>
                  {p.board} &middot; {p.questionCount} question{p.questionCount === 1 ? '' : 's'} &middot;{' '}
                  {serverDate(p.createdAt).toLocaleDateString()}
                </p>
              </div>
              <StatusChip status={p.status} />
            </div>
            {confirming === p.id ? (
              <div role="alertdialog" aria-label={`Delete ${p.title}?`} className={`${ui.alertWarn} mt-t-sm`}>
                <p>Delete &ldquo;{p.title}&rdquo; and its files? This cannot be undone.</p>
                <p className="mt-t-2xs">
                  Mistakes you saved in your notebook from this paper, and its questions inside your notes, will be removed too.
                </p>
                {(inMarking || p.status === 'MARKED') && (
                  <p className="mt-t-2xs">
                    {inMarking ? 'This paper is being marked, and deleting it throws that marking away.' : 'Its marked result will be deleted too.'}
                  </p>
                )}
                {inMarking && (
                  <p className="mt-t-2xs">
                    If marking has started, only the work already done is charged: a free paper stays used, and the rest of any held credits comes back.
                  </p>
                )}
                <div className="mt-t-xs flex gap-t-xs">
                  <button type="button" className={ui.btnDanger} disabled={deleting === p.id} onClick={() => remove(p.id)}>
                    {deleting === p.id ? 'Deleting...' : 'Yes, delete'}
                  </button>
                  <button type="button" className={ui.btnSecondary} onClick={() => setConfirming(null)}>Cancel</button>
                </div>
              </div>
            ) : (
              <div className="mt-t-sm flex flex-wrap items-center gap-t-md">
                {job && (
                  <Link href={job.href} className={ui.btnPrimary}>{job.label}{' '}<span className="sr-only">for {p.title}</span></Link>
                )}
                <Link href={`/my-papers/${p.id}`} className={ui.btnLink}>Open{' '}<span className="sr-only">{p.title}</span></Link>
                <button type="button" className={ui.btnLink} onClick={() => setConfirming(p.id)}>
                  Delete{' '}<span className="sr-only">{p.title}</span>
                </button>
              </div>
            )}
          </li>
          );
        })}
      </ul>
    </>
  );
}
