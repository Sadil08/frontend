'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useLoad } from '@/components/mypapers/useLoad';
import { myPaperService } from '@/services/myPaperService';
import type { MyPaperSummary } from '@/types/marking';
import { Button, ButtonLink } from '@/ui/v2/Button';
import { Callout } from '@/ui/v2/Callout';
import { Card } from '@/ui/v2/Card';
import { Input } from '@/ui/v2/Input';
import { Sheet } from '@/ui/v2/Sheet';
import TopicsOverview from './TopicsOverview';
import StatusChipV2, { displayStatus, nextAction } from './status';
import StudentShell from '../StudentShell';
import { serverDate } from '@/utils/serverTime';

export function filterPapers(papers: MyPaperSummary[], q: string): MyPaperSummary[] {
  const needle = q.trim().toLowerCase();
  if (!needle) return papers;
  return papers.filter((p) => p.title.toLowerCase().includes(needle) || p.board.toLowerCase().includes(needle));
}

const fmtDate = (iso: string) => serverDate(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

export default function MyUploadsV2() {
  return (
    <StudentShell>
      <Body />
    </StudentShell>
  );
}

function Body() {
  const { data, loading, error, reload, setData } = useLoad<MyPaperSummary[]>(() => myPaperService.list().then((l) => l.filter((p) => !p.bundlePaper))); // bundle papers are opened from their bundle
  const [q, setQ] = useState('');
  const [asking, setAsking] = useState<MyPaperSummary | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const shown = useMemo(() => filterPapers(data ?? [], q), [data, q]);

  async function remove(p: MyPaperSummary) {
    setDeleting(true);
    setDeleteError(null);
    try {
      await myPaperService.remove(p.id);
      setData((data ?? []).filter((x) => x.id !== p.id));
      setAsking(null);
    } catch (e) {
      setDeleteError((e as Error).message || 'We could not delete that. Please try again.');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-serif text-step-4 font-bold text-ink">My uploads</h1>
        <ButtonLink href="/my-papers/new">Upload a paper</ButtonLink>
      </div>

      <TopicsOverview />

      {loading && !data ? <p role="status" className="text-step-0 text-ink-soft">Loading your papers&hellip;</p> : null}
      {error ? (
        <Callout tone="pen" title="We could not load your papers">
          {error}{' '}
          <button type="button" className="v2-focus min-h-[44px] rounded-t-md font-semibold underline" onClick={reload}>Try again</button>
        </Callout>
      ) : null}

      {data && data.length === 0 ? (
        <Card className="flex flex-col items-start gap-2" data-testid="empty">
          <h2 className="font-serif text-step-2 font-semibold text-ink">No papers yet</h2>
          <p className="text-step-0 text-ink-soft">Upload a past paper and get it marked.</p>
          <ButtonLink href="/my-papers/new" size="lg">Upload a paper</ButtonLink>
        </Card>
      ) : null}

      {data && data.length > 0 ? (
        <>
          <div className="max-w-md">
            <Input label="Search my uploads" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Title or exam board" />
          </div>
          {shown.length === 0 ? <p role="status" className="text-step-0 text-ink-soft">No uploads match &ldquo;{q}&rdquo;.</p> : null}
          <ul className="m-0 flex list-none flex-col gap-3 p-0" aria-label="My uploads">
            {shown.map((p) => {
              const act = nextAction(p);
              return (
                <li key={p.id}>
                  <Card className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <Link href={`/my-papers/${p.id}`} className="v2-focus inline-flex min-h-[44px] items-center break-words rounded-t-md font-serif text-step-1 font-semibold text-ink no-underline hover:underline">
                        {p.title}
                      </Link>
                      <p className="text-step--1 text-ink-soft">
                        {p.board} &middot; {p.questionCount} question{p.questionCount === 1 ? '' : 's'} &middot; {fmtDate(p.createdAt)}
                      </p>
                      <div className="mt-1"><StatusChipV2 status={displayStatus(p)} /></div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <ButtonLink href={act.href} variant="primary">
                        {act.label}
                        <span className="v2-sr-only"> for {p.title}</span>
                      </ButtonLink>
                      <Button variant="quiet" onClick={() => { setDeleteError(null); setAsking(p); }}>
                        Delete<span className="v2-sr-only"> {p.title}</span>
                      </Button>
                    </div>
                  </Card>
                </li>
              );
            })}
          </ul>
        </>
      ) : null}

      <Sheet open={!!asking} onClose={() => setAsking(null)} title={asking ? `Delete “${asking.title}”?` : 'Delete'}>
        {asking ? (
          <div className="flex flex-col gap-3">
            <p className="text-step-0 text-ink">
              This deletes the paper and its files. It cannot be undone.
              {asking.status === 'MARKED' ? ' Its marked result is deleted too.' : ''}
              {asking.status === 'MARKING' ? ' It is being marked, and deleting it throws that marking away.' : ''}
            </p>
            {deleteError ? <Callout tone="pen" title="Not deleted">{deleteError}</Callout> : null}
            <div className="flex flex-wrap gap-2">
              <Button variant="danger" loading={deleting} loadingLabel="Deleting" onClick={() => void remove(asking)}>Yes, delete it</Button>
              <Button variant="secondary" onClick={() => setAsking(null)}>Keep it</Button>
            </div>
          </div>
        ) : null}
      </Sheet>
    </div>
  );
}
