'use client';

import Link from 'next/link';
import { creditService } from '@/services/creditService';
import { useLoad } from './useLoad';
import { ui } from './ui';

/** Shows the paper-credit balance with a clear no-credit state. */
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
  if (data.paperCredits <= 0) {
    return (
      <div className={ui.alertWarn} role="status" data-testid="no-credit">
        <p className="font-medium text-ink">You have no paper credits left.</p>
        <p className="mt-t-2xs">
          You can still upload a paper and let us read its questions for free. Marking needs 1 credit. Buying more
          is not available yet; we will let you know when it is. Meanwhile you can{' '}
          <Link href="/bundles" className={ui.btnLink}>browse bundles</Link>.
        </p>
      </div>
    );
  }
  return (
    <p className="text-step-0 text-ink" role="status" data-testid="credit-balance">
      Paper credits: <strong>{data.paperCredits}</strong>
      <span className={`${ui.muted} ml-t-xs`}>(1 credit marks 1 paper)</span>
    </p>
  );
}
