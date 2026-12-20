'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Input, useToast } from '@/ui/v2';
import { Busy, Empty, Pager } from '@/components/v2student/legacy/kit';
import { BundleWorkCard } from '@/components/BundleWorkCard';
import { bundleWorkService, type BundleKind, type BundleWorkPage } from '@/services/bundleWorkService';

const SIZE = 12;

/** The papers of a bundle the student owns: searched by name and paged on the server, so a big bundle stays fast. */
export default function BundleWorkList({ bundleId, kind = 'bundle' }: { bundleId: number; kind?: BundleKind }) {
  const toast = useToast();
  const router = useRouter();
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(0);
  const [data, setData] = useState<BundleWorkPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyPaper, setBusyPaper] = useState<number | null>(null);
  const latest = useRef(0);

  // a pause in typing starts the search, from the first page
  useEffect(() => {
    const t = setTimeout(() => {
      setQ(text.trim());
      setPage(0);
    }, 300);
    return () => clearTimeout(t);
  }, [text]);

  useEffect(() => {
    const mine = ++latest.current;
    setLoading(true);
    bundleWorkService
      .list(bundleId, { q, page, size: SIZE }, kind)
      .then((r) => mine === latest.current && setData(r))
      .catch(() => mine === latest.current && toast.push({ tone: 'pen', title: 'Failed to load papers' }))
      .finally(() => mine === latest.current && setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bundleId, kind, q, page]);

  const start = async (paperId: number) => {
    setBusyPaper(paperId);
    try {
      const made = await bundleWorkService.start(bundleId, paperId, kind);
      router.push(`/my-papers/${made.id}/workspace`);
    } catch (e) {
      toast.push({ tone: 'pen', title: e instanceof Error ? e.message : 'Could not open the paper' });
      setBusyPaper(null);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <Input label="Search papers by name" type="search" value={text} onChange={(e) => setText(e.target.value)} />
      {loading && !data ? <Busy label="Loading papers" /> : null}
      {data && data.items.length === 0 ? <Empty title={q ? 'No paper matches' : 'No papers here'}>{q ? 'Try a different name.' : 'This bundle has no papers yet.'}</Empty> : null}
      <ul className="v2s-grid-cards" aria-label="Papers" aria-busy={loading}>
        {(data?.items ?? []).map((paper) => (
          <li key={paper.paperId}>
            <BundleWorkCard paper={paper} busy={busyPaper === paper.paperId} onStart={() => void start(paper.paperId)} />
          </li>
        ))}
      </ul>
      {data ? <Pager page={page} pageSize={data.size} total={data.total} onPage={setPage} label="Pages of papers" /> : null}
    </div>
  );
}
