'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { notifyCreditsChanged } from '@/components/credits/events';
import { useLoad } from '@/components/mypapers/useLoad';
import { AI_SCHEME_LABEL } from '@/content/marketing';
import { ConflictError, NoCreditError, PaperLockedError } from '@/services/apiErrors';
import { creditService } from '@/services/creditService';
import { myPaperService, type MarkPrice } from '@/services/myPaperService';
import type { SchemeSource } from '@/types/marking';
import { Button } from '@/ui/v2/Button';
import { Callout } from '@/ui/v2/Callout';
import { Chip } from '@/ui/v2/Chip';
import { cx } from '@/ui/v2/cx';

const amount = (n: number) => String(Math.round(n * 100) / 100);

/** The cost line shown right above the confirm button while the free paper is unused. Pure for tests. */
export function markCostLine(freePapers: number | null): string {
  if (freePapers === null) return 'Your free paper is used first. If marking fails, nothing is charged.';
  if (freePapers <= 0) return 'Your free paper is used.';
  return 'This is your free paper. If marking fails, you get it back.';
}

/** The cost line when the free paper is used up and marking is paid in credits at the listed price. */
export function aiMarkCostLine(price: MarkPrice): string {
  const short = price.aiBalance < price.estimateCredits;
  return `Marking this paper costs ${amount(price.estimateCredits)} credits, and never more than ${amount(price.holdCredits)}: `
    + `up to that is set aside while it runs and what is not used comes back. You have ${amount(price.aiBalance)}.`
    + (short ? ' That is not enough yet.' : ' If marking fails, nothing is charged.');
}

/** Scheme choice, the cost with the balance, and "Mark my paper". Nothing is spent until the button is pressed. */
export default function MarkPanelV2({ paperId, hasSchemeFiles, summary, secondary, bundlePaper }: { paperId: string; hasSchemeFiles: boolean; summary?: string; secondary?: ReactNode; bundlePaper?: boolean }) {
  const router = useRouter();
  const credits = useLoad(() => creditService.getCredits());
  const [source, setSource] = useState<SchemeSource>(hasSchemeFiles ? 'UPLOADED' : 'AI');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ kind: 'credit' | 'conflict' | 'other'; message: string } | null>(null);
  const price = useLoad(() => myPaperService.markPrice(paperId), [paperId]);
  const balance = credits.data ? credits.data.paperCredits : null;
  const aiMode = !bundlePaper && price.data?.mode === 'AI_CREDITS';
  const none = aiMode ? price.data!.aiBalance < price.data!.estimateCredits : !bundlePaper && balance !== null && balance <= 0;

  async function start() {
    setBusy(true);
    setError(null);
    try {
      const scheme = bundlePaper ? 'OFFICIAL' : source;
      const { jobId } = await (aiMode ? myPaperService.mark(paperId, scheme, price.data!.holdCredits) : myPaperService.mark(paperId, scheme));
      notifyCreditsChanged();
      router.push(`/jobs/${jobId}`);
    } catch (e) {
      if (e instanceof NoCreditError) setError({ kind: 'credit', message: 'You do not have enough credits to mark this paper yet.' });
      else if (e instanceof PaperLockedError) setError({ kind: 'conflict', message: 'This paper is already being marked, or has been marked.' });
      else if (e instanceof ConflictError && e.message.startsWith('The price has changed')) {
        setError({ kind: 'other', message: e.message });
        price.reload();
      } else if (e instanceof ConflictError) setError({ kind: 'conflict', message: e.message.startsWith('Read the questions') ? e.message : 'This paper is already being marked, or has been marked.' });
      else setError({ kind: 'other', message: (e as Error).message || 'Something went wrong. Please try again.' });
      setBusy(false);
    }
  }

  const option = (value: SchemeSource, title: string, body: string, disabled?: boolean) => (
    <label
      className={cx(
        'flex min-h-[44px] cursor-pointer items-start gap-3 rounded-t-md border p-3',
        source === value ? 'border-accent bg-accent-soft' : 'border-line-strong bg-surface-raised',
        disabled && 'cursor-not-allowed opacity-60',
      )}
    >
      <input type="radio" name="scheme" className="v2-focus mt-1 h-5 w-5 shrink-0 accent-[rgb(var(--c-accent))]" checked={source === value} disabled={disabled} onChange={() => setSource(value)} />
      <span className="min-w-0">
        <span className="block font-semibold text-ink">{title}</span>
        <span className="block text-step--1 text-ink-soft">{body}</span>
      </span>
    </label>
  );

  return (
    <div className="flex flex-col gap-4">
      {summary ? <p className="text-step-0 text-ink">{summary}</p> : null}
      {bundlePaper ? (
        <Chip tone="positive">Marked against the official answers</Chip>
      ) : (<>
      <fieldset className="m-0 flex min-w-0 flex-col gap-2 border-0 p-0">
        <legend className="mb-1 p-0 text-step-0 font-semibold text-ink">Which mark scheme should we use?</legend>
        {option('AI', 'Let AI write the mark scheme', 'It may differ from the official one, and the result will say so.')}
        {option('UPLOADED', 'Use the mark scheme I uploaded', hasSchemeFiles ? 'The result will say it was marked against your official scheme.' : 'None uploaded.', !hasSchemeFiles)}
      </fieldset>
      <div data-testid="scheme-preview">
        {source === 'AI' ? <Callout tone="caution" title="AI-written scheme">{AI_SCHEME_LABEL}</Callout> : <Chip tone="positive">Official scheme (uploaded)</Chip>}
      </div>
      </>)}

      <div className="rounded-t-md border border-line bg-surface-sunken p-3" data-testid="mark-cost">
        <p className="text-step-0 font-semibold text-ink">Cost</p>
        <p className={cx('text-step-0', none ? 'font-semibold text-caution' : 'text-ink')}>
          {bundlePaper ? 'Included in your bundle: nothing more to pay.' : aiMode ? aiMarkCostLine(price.data!) : markCostLine(balance)}
        </p>
      </div>

      {none && aiMode ? (
        <p className="text-step-0"><Link href="/wallet" className="v2-focus inline-flex min-h-[44px] items-center font-semibold text-accent underline">Get credits</Link></p>
      ) : null}

      {error ? (
        <Callout tone="pen" title="Not started">
          {error.message}{' '}
          {error.kind === 'conflict' ? <Link href={`/my-papers/${paperId}`} className="v2-focus inline-flex min-h-[44px] items-center rounded-t-md font-semibold underline">Open the paper</Link> : null}
        </Callout>
      ) : null}

      <div className="flex flex-wrap gap-2">
        {secondary}
        <Button size="lg" onClick={() => void start()} loading={busy} loadingLabel="Starting" disabled={none}>
          {bundlePaper || aiMode ? 'Mark my paper' : 'Mark my paper (free)'}
        </Button>
      </div>
    </div>
  );
}
