'use client';

import Link from 'next/link';
import MarkPanel from '@/components/mypapers/MarkPanel';
import MarkPanelV2 from '@/components/v2/flow/MarkPanelV2';
import ModalShell from '@/components/mypapers/ModalShell';
import { ui } from '@/components/mypapers/ui';

interface Props {
  paperId: string;
  answered: number;
  total: number;
  hasSchemeFiles: boolean;
  /** A bundle paper is always marked against the official answers: no scheme choice to show. */
  bundlePaper?: boolean;
  onClose: () => void;
}

/** Confirm step before marking. The scheme choice and the mark call live in MarkPanel (same as ?step=mark). */
export default function FinishDialog({ paperId, answered, total, hasSchemeFiles, bundlePaper, onClose }: Props) {
  return (
    <ModalShell labelledBy="finish-title" onClose={onClose} className={`${ui.card} w-full max-w-lg`}>
      <h2 id="finish-title" className={ui.h2}>Finish and check</h2>
      {bundlePaper ? (
        <MarkPanelV2
          paperId={paperId}
          hasSchemeFiles={false}
          bundlePaper
          summary={`You answered ${answered} of ${total} questions. Questions you have not answered are left out of your total.`}
          secondary={<button type="button" className={ui.btnSecondary} onClick={onClose}>Keep answering</button>}
        />
      ) : (
      <MarkPanel
        paperId={paperId}
        hasSchemeFiles={hasSchemeFiles}
        summary={`You answered ${answered} of ${total} questions. Questions you have not answered are left out of your total.`}
        secondary={<button type="button" className={ui.btnSecondary} onClick={onClose}>Keep answering</button>}
      />
      )}
      <p className="mt-t-sm"><Link href={`/my-papers/${paperId}?step=mark`} className={ui.btnLink}>Go to the marking page</Link></p>
    </ModalShell>
  );
}
