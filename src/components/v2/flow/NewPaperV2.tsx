'use client';

import { useRouter } from 'next/navigation';
import { FormEvent, useState } from 'react';
import { useLoad } from '@/components/mypapers/useLoad';
import { creditService } from '@/services/creditService';
import { myPaperService } from '@/services/myPaperService';
import type { PaperBoard } from '@/types/marking';
import { Button } from '@/ui/v2/Button';
import { Callout } from '@/ui/v2/Callout';
import { Card } from '@/ui/v2/Card';
import { Chip } from '@/ui/v2/Chip';
import { Input } from '@/ui/v2/Input';
import { SegmentedControl } from '@/ui/v2/SegmentedControl';
import { AI_SCHEME_LABEL } from '@/content/marketing';
import StudentShell from '../StudentShell';
import UploadDropzone from './UploadDropzone';
import type { UploadFn } from './uploadQueue';

type Ids = { fileIds: string[]; uploading: boolean };
const EMPTY: Ids = { fileIds: [], uploading: false };
const BOARDS = [
  { value: 'CAMBRIDGE' as const, label: 'Cambridge' },
  { value: 'EDEXCEL' as const, label: 'Edexcel' },
  { value: 'OTHER' as const, label: 'Other' },
];

/** What the student is told before confirming. Pure so it can be tested without a browser. {@code freePapers} is what is left of the free paper. */
export function costSummary(freePapers: number | null): { free: string; marking: string; low: boolean } {
  const free = 'Creating the paper and reading its questions is free.';
  if (freePapers === null) return { free, marking: 'Marking later uses your free paper, or credits at the listed price.', low: false };
  if (freePapers <= 0) return { free, marking: 'Marking later uses credits. You will see the price before you confirm.', low: false };
  return { free, marking: `Marking later uses your free paper (you have ${freePapers}). If marking fails, you get it back.`, low: false };
}

export default function NewPaperV2({ upload }: { upload?: UploadFn }) {
  return (
    <StudentShell>
      <Form upload={upload} />
    </StudentShell>
  );
}

function Form({ upload }: { upload?: UploadFn }) {
  const router = useRouter();
  const credits = useLoad(() => creditService.getCredits());
  const [title, setTitle] = useState('');
  const [board, setBoard] = useState<PaperBoard>('CAMBRIDGE');
  const [qp, setQp] = useState<Ids>(EMPTY);
  const [ms, setMs] = useState<Ids>(EMPTY);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const busy = qp.uploading || ms.uploading;
  const canSubmit = title.trim().length > 0 && qp.fileIds.length > 0 && !busy && !submitting;
  const cost = costSummary(credits.data ? credits.data.paperCredits : null);
  const official = ms.fileIds.length > 0;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    setSubmitting(true);
    setError(null);
    try {
      const { id } = await myPaperService.create({
        title: title.trim(),
        subject: 'MATHS',
        board,
        questionPaperFileIds: qp.fileIds,
        ...(ms.fileIds.length ? { markSchemeFileIds: ms.fileIds } : {}),
      });
      router.push(`/my-papers/${id}`);
    } catch (err) {
      setError((err as Error).message);
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="flex max-w-3xl flex-col gap-6">
      <div>
        <h1 className="font-serif text-step-4 font-bold text-ink">Upload a paper</h1>
        <p className="mt-1 text-step-0 text-ink-soft">Your files are private to you. Photos of your papers are deleted after 90 days; pictures you save in a notepad stay until you remove them.</p>
      </div>

      <Input label="Paper title" required placeholder="e.g. Pure Maths 1, June 2023" maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} />

      <div className="flex flex-col gap-1">
        <span id="board-l" className="text-step-0 font-semibold text-ink">Exam board</span>
        <SegmentedControl<PaperBoard> label="Exam board" options={BOARDS} value={board} onChange={setBoard} className="self-start" />
        <p className="text-step--1 text-ink-soft">Subject: Maths</p>
      </div>

      <UploadDropzone kind="QUESTION_PAPER" label="Question paper" required hint="Photos or a PDF of the question paper. JPG, PNG, WebP or PDF, up to 15 MB each." onChange={setQp} upload={upload} />

      <div className="flex flex-col gap-3">
        <UploadDropzone kind="MARK_SCHEME" label="Mark scheme (optional)" hint="If you have the official mark scheme, add it. Otherwise we will write one for you." onChange={setMs} upload={upload} />
        <div data-testid="scheme-label">
          {official ? (
            <Chip tone="positive">Official scheme (uploaded): marked against the scheme you uploaded</Chip>
          ) : (
            <Callout tone="caution" title="AI-written scheme">{AI_SCHEME_LABEL}</Callout>
          )}
        </div>
      </div>

      <Card className="flex flex-col gap-2" role="group" aria-labelledby="cost-h" data-testid="cost-panel">
        <h2 id="cost-h" className="font-serif text-step-1 font-semibold text-ink">What this costs</h2>
        <p className="text-step-0 text-ink">{cost.free}</p>
        <p className={cost.low ? 'text-step-0 font-semibold text-caution' : 'text-step-0 text-ink'} data-testid="cost-marking">{cost.marking}</p>
        <p className="text-step--1 text-ink-soft">You will be asked again, with the cost, before anything is marked.</p>
      </Card>

      {error ? <Callout tone="pen" title="We could not create the paper">{error}</Callout> : null}

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <Button type="submit" size="lg" disabled={!canSubmit} loading={submitting} loadingLabel="Creating">
          Create paper (free)
        </Button>
        {busy ? <p role="status" className="text-step--1 text-ink-soft">Waiting for uploads to finish&hellip;</p> : null}
        {!busy && qp.fileIds.length === 0 ? <p className="text-step--1 text-ink-soft">Add at least one question paper file.</p> : null}
      </div>
    </form>
  );
}
