'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ButtonLink, Button, Callout, Card } from '@/ui/v2';
import { paymentService } from '@/services/paymentService';
import { money, pricingService, type Prices } from '@/services/pricingService';
import { creditService } from '@/services/creditService';
import type { Credits } from '@/types/marking';
import { useLoad } from '@/components/mypapers/useLoad';
import StudentFrame from '@/components/v2student/StudentFrame';
import { CREDIT_TERMS, creditLevel, creditWord, freePaperWord, paymentCopy, type PaymentView } from './creditsModel';
import { serverDate } from '@/utils/serverTime';

/** Credits screen (v2): balance as a numeral, how credits work, and the packs on sale. Calm, outside the marking flow. */
export default function CreditsV2() {
  const { data, loading, error, reload } = useLoad<Credits>(() => creditService.getCredits(), []);
  return (
    <StudentFrame current="credits">
      <div className="v2s-page" data-testid="credits-v2">
        <header>
          <h1 className="font-serif text-step-3 font-bold">Credits</h1>
          <p className="mt-1 text-ink-soft">What you have to spend, how it works, and how to get more.</p>
        </header>

        {loading && !data ? (
          <p role="status" className="py-8 text-center text-ink-soft">
            Loading your balance...
          </p>
        ) : null}
        {error ? (
          <Callout tone="pen" title="We could not load your balance">
            {error}
            <div className="mt-3">
              <Button variant="secondary" onClick={reload}>
                Try again
              </Button>
            </div>
          </Callout>
        ) : null}

        <div className="v2s-credit-grid">
          {data ? <Balance credits={data} /> : null}
          <Card className="flex flex-col gap-3 sm:p-6" role="region" aria-labelledby="v2-terms-h">
            <h2 id="v2-terms-h" className="font-serif text-step-2 font-semibold">
              How credits work
            </h2>
            <ul className="list-disc pl-5" data-testid="credit-terms">
              {CREDIT_TERMS.map((t) => (
                <li key={t} className="mb-1 max-w-prose">
                  {t}
                </li>
              ))}
            </ul>
          </Card>
        </div>
        <Packs />
      </div>
    </StudentFrame>
  );
}

function Balance({ credits }: { credits: Credits }) {
  const owned = Math.floor(credits.aiCredits ?? 0);
  const level = creditLevel(owned, credits.paperCredits);
  return (
    <Card className="flex flex-col gap-3 sm:p-6" role="region" aria-labelledby="v2-balance-h" data-testid="balance-card" data-level={level}>
      <h2 id="v2-balance-h" className="text-step--1 font-semibold uppercase tracking-wide text-ink-soft">
        Your balance
      </h2>
      <p className="v2s-score-num v2s-tabular" role="img" aria-label={creditWord(owned)} data-testid="balance-num">
        <span aria-hidden="true">{owned}</span>
      </p>
      <p className="text-step-1 text-ink-soft" aria-hidden="true">
        {owned === 1 ? 'credit' : 'credits'}
      </p>
      {credits.paperCredits > 0 ? <p className="font-semibold text-ink">Plus {freePaperWord(credits.paperCredits)}.</p> : null}
      {level === 'zero' ? (
        <Callout tone="caution" title="No credits left">
          You can still read your past results and your notebook. Buy a pack below to mark another paper.
        </Callout>
      ) : null}
      {credits.trialCredits && credits.trialEndsAt ? (
        <p className="text-step--1 text-ink-soft" data-testid="trial-note">
          {credits.trialCredits} of these are your free trial. Use them by{' '}
          {serverDate(credits.trialEndsAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}. They cannot buy bundles.
        </p>
      ) : null}
      {level !== 'zero' ? (
        <div>
          <ButtonLink href="/start">Mark a paper</ButtonLink>
        </div>
      ) : null}
    </Card>
  );
}

/** The packs on sale, from the price list. Paying happens on PayHere's page. */
function Packs() {
  const { data, error, reload } = useLoad<Prices>(() => pricingService.list(), []);
  const [buying, setBuying] = useState<string | null>(null);
  const [problem, setProblem] = useState('');

  async function buy(pack: string) {
    setBuying(pack);
    setProblem('');
    try {
      await paymentService.startCheckout(pack);
    } catch (e: any) {
      setProblem(e?.response?.data?.error || 'Could not start checkout. Please try again.');
      setBuying(null);
    }
  }

  return (
    <section aria-labelledby="packs-h" className="flex flex-col gap-3">
      <h2 id="packs-h" className="font-serif text-step-2 font-semibold text-ink">Buy credits</h2>
      {error ? (
        <Callout tone="pen" title="We could not load the packs">
          {error}
          <div className="mt-3"><Button variant="secondary" onClick={reload}>Try again</Button></div>
        </Callout>
      ) : null}
      {problem ? <Callout tone="pen" title="Checkout did not start">{problem}</Callout> : null}
      <ul className="m-0 grid list-none gap-3 p-0 sm:grid-cols-3">
        {data?.packs.map((p) => (
          <li key={p.code}>
            <Card className="flex h-full flex-col items-start gap-2 p-4" data-testid={`pack-${p.code}`}>
              <h3 className="font-serif text-step-1 font-bold text-ink">{p.label}</h3>
              <p className="font-serif text-step-3 font-bold tabular-nums text-ink">{money(p)}</p>
              <p className="text-step-0 tabular-nums text-ink-soft">{p.credits} credits</p>
              <Button className="mt-auto" loading={buying === p.code} loadingLabel="Opening PayHere" disabled={buying !== null} onClick={() => void buy(p.code)}>
                Buy {p.label}
              </Button>
            </Card>
          </li>
        ))}
      </ul>
      <p className="text-step--1 text-ink-soft">
        You enter your card details on PayHere&apos;s secure page, never here. Credits do not expire.{' '}
        <Link href="/pricing" className="v2-focus rounded-t-sm text-accent underline">What things cost</Link>{' · '}
        <Link href="/refunds" className="v2-focus rounded-t-sm text-accent underline">Refunds</Link>
      </p>
    </section>
  );
}

/** Payment result card (return / cancelled pages): one status block, one next step. */
export function PaymentStatusV2({ view }: { view: PaymentView }) {
  const c = paymentCopy(view);
  return (
    <StudentFrame current="credits">
      <div className="v2s-page max-w-xl" data-testid="payment-status" data-view={view}>
        <h1 className="font-serif text-step-3 font-bold">Payment</h1>
        <Callout tone={c.tone} title={c.title}>
          {view === 'checking' ? <span role="status">{c.body}</span> : c.body}
        </Callout>
        {c.action ? (
          <div>
            <ButtonLink href={c.action.href}>{c.action.label}</ButtonLink>
          </div>
        ) : null}
      </div>
    </StudentFrame>
  );
}
