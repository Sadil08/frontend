'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { myPaperService } from '@/services/myPaperService';
import { ConflictError, NoCreditError, PaperLockedError } from '@/services/apiErrors';
import { notifyCreditsChanged } from '@/components/credits/events';
import { SchemeSource } from '@/types/marking';
import { ui } from './ui';

interface Props {
  paperId: string;
  hasSchemeFiles: boolean;
  /** shown above the choice, e.g. "You answered 3 of 5 questions." */
  summary?: string;
  /** extra buttons rendered before the primary action (e.g. "Keep answering") */
  secondary?: React.ReactNode;
  busyExternal?: boolean;
  autoFocusRef?: React.Ref<HTMLButtonElement>;
}

/** Scheme choice + "Mark my paper". Shared by the workspace finish dialog and /my-papers/[id]?step=mark. */
export default function MarkPanel({ paperId, hasSchemeFiles, summary, secondary, autoFocusRef }: Props) {
  const router = useRouter();
  const [source, setSource] = useState<SchemeSource>(hasSchemeFiles ? 'UPLOADED' : 'AI');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ kind: 'credit' | 'conflict' | 'other'; message: string } | null>(null);

  async function start() {
    setBusy(true);
    setError(null);
    try {
      const { jobId } = await myPaperService.mark(paperId, source);
      notifyCreditsChanged();
      router.push(`/jobs/${jobId}`);
    } catch (e) {
      if (e instanceof NoCreditError) setError({ kind: 'credit', message: 'You have no paper credits left, so we cannot mark this paper yet.' });
      else if (e instanceof PaperLockedError) setError({ kind: 'conflict', message: 'This paper is already being marked, or has been marked.' });
      else if (e instanceof ConflictError) setError({ kind: 'conflict', message: e.message.startsWith('Read the questions') ? e.message : 'This paper is already being marked, or has been marked.' });
      else setError({ kind: 'other', message: (e as Error).message || 'Something went wrong. Please try again.' });
      setBusy(false);
    }
  }

  return (
    <div>
      {summary && <p className="text-ink">{summary}</p>}
      <fieldset className="mt-t-md">
        <legend className={ui.label}>Which mark scheme should we use?</legend>
        <label className="flex min-h-[2.75rem] items-center gap-t-xs text-ink">
          <input type="radio" name="scheme" checked={source === 'AI'} onChange={() => setSource('AI')} />
          Let AI write the mark scheme
        </label>
        <label className={`flex min-h-[2.75rem] items-center gap-t-xs ${hasSchemeFiles ? 'text-ink' : 'text-ink-faint'}`}>
          <input type="radio" name="scheme" checked={source === 'UPLOADED'} disabled={!hasSchemeFiles} onChange={() => setSource('UPLOADED')} />
          Use the mark scheme I uploaded {!hasSchemeFiles && '(none uploaded)'}
        </label>
        {source === 'AI' && (
          <p className={`${ui.muted} mt-t-2xs`}>An AI-written scheme can differ from the official one, so the result will say so clearly.</p>
        )}
      </fieldset>
      {error && (
        <div role="alert" className={`${ui.alertError} mt-t-sm`}>
          {error.message}{' '}
          {error.kind === 'credit' && <Link href="/start" className={ui.btnLink}>See how to get a credit</Link>}
          {error.kind === 'conflict' && <Link href={`/my-papers/${paperId}`} className={ui.btnLink}>Open the paper</Link>}
        </div>
      )}
      <div className="mt-t-md flex flex-wrap gap-t-xs">
        {secondary}
        <button ref={autoFocusRef} type="button" className={ui.btnPrimary} onClick={() => void start()} disabled={busy}>
          {busy ? 'Starting…' : 'Mark my paper (uses 1 credit)'}
        </button>
      </div>
    </div>
  );
}
