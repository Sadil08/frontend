'use client';

import Link from 'next/link';
import { freePaperWord } from '@/components/credits/v2/creditsModel';
import { creditService } from '@/services/creditService';
import { useLoad } from './useLoad';
import { ui } from './ui';

/** Shows the credit balance and any free paper, with a clear nothing-left state. */
export default function CreditBalance() {
  const { data, loading, error, reload } = useLoad(() => creditService.getCredits());
  if (loading) return <p className={ui.muted} role="status">Checking your credits...</p>;
  if (error || !data) {
    return (
      <div className={ui.alertError} role="alert">
        We could not load your credits. <button type="button" className={ui.btnLink} onClick={reload}>Try again</button>
      </div>
    );
  }
  const credits = Math.floor(data.aiCredits ?? 0);
  if (data.paperCredits <= 0 && credits <= 0) {
    return (
      <div className={ui.alertWarn} role="status" data-testid="no-credit">
        <p className="font-medium text-ink">You have no credits left.</p>
        <p className={ui.muted}>
          You can still upload a paper and let us read its questions for free. <Link href="/wallet" className={ui.btnLink}>Get credits</Link> to mark it.
        </p>
      </div>
    );
  }
  return (
    <p className="text-step-0 text-ink" role="status" data-testid="credit-balance">
      Credits: <strong>{credits}</strong>
      {data.paperCredits > 0 ? <span className={`${ui.muted} ml-t-xs`}>and {freePaperWord(data.paperCredits)}</span> : null}
    </p>
  );
}
