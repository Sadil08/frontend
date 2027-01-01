'use client';

import Link from 'next/link';
import PaperPane from '@/components/workspace/v2/PaperPane';
import type { SignedUrls } from '@/hooks/useSignedUrls';
import type { PaperQuestion } from '@/types/marking';
import { adminFigureService, type PreviewQuestion } from '@/services/adminFigureService';
import { Callout, Chip } from '@/ui/v2';
import { Loading, PageHeader, useLoad } from './kit';
import '@/ui/v2/workspace.css';

/** No uploaded pages exist for a catalog paper, so there is nothing to sign. */
const NO_URLS: SignedUrls = { urlFor: () => undefined, refresh: async () => {}, refreshIfStale: async () => {} };

export function toPaperQuestion(q: PreviewQuestion): PaperQuestion {
  return {
    id: String(q.id),
    number: q.number,
    partLabel: q.partLabel,
    label: q.label,
    text: q.text,
    maxMarks: q.maxMarks ?? 0,
    hasDiagram: q.hasDiagram,
    imageUrl: q.imageUrl ?? undefined,
    stem: q.stem ?? undefined,
    partText: q.partText ?? undefined,
    showsFigure: q.showsFigure ?? undefined,
    answerIsDrawing: q.answerIsDrawing ?? undefined,
  } as PaperQuestion;
}

/** What each question looks like to a student, in the order they meet them, so a paper can be checked before anyone buys it. */
export default function StudentPreview({ paperId }: { paperId: number }) {
  const load = useLoad(() => adminFigureService.preview(paperId), `preview-${paperId}`);
  const d = load.data;
  const sum = d ? d.questions.reduce((n, q) => n + (q.maxMarks ?? 0), 0) : 0;
  return (
    <div className="flex flex-col gap-4">
      <PageHeader eyebrow="Student view" title={d?.name ?? 'Paper'}>
        <Link href={`/admin/figures/${paperId}`} className="v2-focus min-h-[44px] font-semibold text-accent underline">Figures</Link>
        <Link href={`/admin/schemes/${paperId}`} className="v2-focus min-h-[44px] font-semibold text-accent underline">Mark scheme</Link>
      </PageHeader>
      <Callout tone="info" title="This is what a student sees">
        Each question is drawn by the same code as the student workspace, in the same order. The mark scheme and answers are not shown here.
      </Callout>
      {load.loading && !d ? <Loading what="the paper" /> : null}
      {load.error ? <Callout tone="pen" title="Could not load this paper">{load.error.message}</Callout> : null}
      {d ? (
        <>
          <div className="flex flex-wrap gap-2">
            <Chip>{d.questions.length} questions</Chip>
            <Chip tone={d.totalMarks != null && d.totalMarks === sum ? 'positive' : 'caution'}>
              {sum} marks added up{d.totalMarks != null ? ` of ${d.totalMarks}` : ''}
            </Chip>
          </div>
          {d.questions.map((q) => (
            <div key={q.id} className="adm-preview rounded-md border border-line p-2" data-testid="preview-question">
              <PaperPane question={toPaperQuestion(q)} files={[]} urls={NO_URLS} />
            </div>
          ))}
        </>
      ) : null}
    </div>
  );
}
