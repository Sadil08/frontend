'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';
import MarkPanel from '@/components/mypapers/MarkPanel';
import { ui } from '@/components/mypapers/ui';

interface Props {
  paperId: string;
  answered: number;
  total: number;
  hasSchemeFiles: boolean;
  onClose: () => void;
}

/** Confirm step before marking. The scheme choice and the mark call live in MarkPanel (same as ?step=mark). */
export default function FinishDialog({ paperId, answered, total, hasSchemeFiles, onClose }: Props) {
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => first.current?.focus(), []);
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink/40 p-t-md" onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <div role="dialog" aria-modal="true" aria-labelledby="finish-title" className={`${ui.card} w-full max-w-lg`}>
        <h2 id="finish-title" className={ui.h2}>Finish and check</h2>
        <MarkPanel
          paperId={paperId}
          hasSchemeFiles={hasSchemeFiles}
          summary={`You answered ${answered} of ${total} questions. Questions you have not answered score zero.`}
          autoFocusRef={first}
          secondary={<button type="button" className={ui.btnSecondary} onClick={onClose}>Keep answering</button>}
        />
        <p className="mt-t-sm"><Link href={`/my-papers/${paperId}?step=mark`} className={ui.btnLink}>Go to the marking page</Link></p>
      </div>
    </div>
  );
}
