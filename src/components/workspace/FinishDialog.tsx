'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { myPaperService } from '@/services/myPaperService';
import { ConflictError, NoCreditError } from '@/services/apiErrors';
import { SchemeSource } from '@/types/marking';
import { ui } from '@/components/mypapers/ui';

interface Props {
  paperId: string;
  answered: number;
  total: number;
  hasSchemeFiles: boolean;
  onClose: () => void;
}

/**
 * Confirm step before marking.
 * TODO(F3): the marking start screen at /my-papers/{id}?step=mark will own this (scheme choice, credit
 * balance, copy). Until it exists this dialog calls POST /my-papers/{id}/mark itself and routes to /jobs/{jobId}.
 */
export default function FinishDialog({ paperId, answered, total, hasSchemeFiles, onClose }: Props) {
  const router = useRouter();
  const [source, setSource] = useState<SchemeSource>(hasSchemeFiles ? 'UPLOADED' : 'AI');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ kind: 'credit' | 'conflict' | 'other'; message: string } | null>(null);
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => first.current?.focus(), []);

  async function start() {
    setBusy(true);
    setError(null);
    try {
      const { jobId } = await myPaperService.mark(paperId, source);
      router.push(`/jobs/${jobId}`);
    } catch (e) {
      if (e instanceof NoCreditError) setError({ kind: 'credit', message: 'You have no paper credits left, so we cannot mark this paper yet.' });
      else if (e instanceof ConflictError) setError({ kind: 'conflict', message: 'This paper is already being marked, or has been marked.' });
      else setError({ kind: 'other', message: (e as Error).message || 'Something went wrong. Please try again.' });
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink/40 p-t-md" onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <div role="dialog" aria-modal="true" aria-labelledby="finish-title" className={`${ui.card} w-full max-w-lg`}>
        <h2 id="finish-title" className={ui.h2}>Finish and check</h2>
        <p className="mt-t-xs text-ink">You answered {answered} of {total} questions. Questions you have not answered score zero.</p>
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
        </fieldset>
        {error && (
          <div role="alert" className={`${ui.alertError} mt-t-sm`}>
            {error.message}{' '}
            {error.kind === 'credit' && <Link href="/start" className={ui.btnLink}>See how to get a credit</Link>}
            {error.kind === 'conflict' && <Link href={`/my-papers/${paperId}`} className={ui.btnLink}>Open the paper</Link>}
          </div>
        )}
        <div className="mt-t-md flex flex-wrap gap-t-xs">
          <button ref={first} type="button" className={ui.btnSecondary} onClick={onClose} disabled={busy}>Keep answering</button>
          <button type="button" className={ui.btnPrimary} onClick={() => void start()} disabled={busy}>
            {busy ? 'Starting…' : 'Mark my paper (uses 1 credit)'}
          </button>
          <Link href={`/my-papers/${paperId}?step=mark`} className={`${ui.btnLink} self-center`}>Go to the marking page</Link>
        </div>
      </div>
    </div>
  );
}
