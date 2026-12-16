'use client';

import { ButtonLink, Button, Callout, Card } from '@/ui/v2';
import { creditService } from '@/services/creditService';
import type { Credits } from '@/types/marking';
import { useLoad } from '@/components/mypapers/useLoad';
import StudentFrame from '@/components/v2student/StudentFrame';
import { CREDIT_TERMS, creditLevel, creditWord, paymentCopy, type PaymentView } from './creditsModel';

/** Credits screen (v2): balance as a numeral, what it means, how credits work. Calm, outside the marking flow, no purchase prompts. */
export default function CreditsV2() {
  const { data, loading, error, reload } = useLoad<Credits>(() => creditService.getCredits(), []);
  return (
    <StudentFrame current="credits">
      <div className="v2s-page" data-testid="credits-v2">
        <header>
          <h1 className="font-serif text-step-3 font-bold">Credits</h1>
          <p className="mt-1 text-ink-soft">What you have to mark papers with, and how it works.</p>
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
            <p className="text-step--1 text-ink-soft">Buying more credits is not open yet. When it is, the exact price and terms will be shown here first.</p>
          </Card>
        </div>
      </div>
    </StudentFrame>
  );
}

function Balance({ credits }: { credits: Credits }) {
  const level = creditLevel(credits.paperCredits);
  return (
    <Card className="flex flex-col gap-3 sm:p-6" role="region" aria-labelledby="v2-balance-h" data-testid="balance-card" data-level={level}>
      <h2 id="v2-balance-h" className="text-step--1 font-semibold uppercase tracking-wide text-ink-soft">
        Your balance
      </h2>
      <p className="v2s-score-num v2s-tabular" role="img" aria-label={creditWord(credits.paperCredits)} data-testid="balance-num">
        <span aria-hidden="true">{credits.paperCredits}</span>
      </p>
      <p className="text-step-1 text-ink-soft" aria-hidden="true">
        {credits.paperCredits === 1 ? 'paper credit' : 'paper credits'}
      </p>
      {level === 'zero' ? (
        <Callout tone="caution" title="No credits left">
          You need one paper credit to mark a paper. You can still read your past results and your notebook.
        </Callout>
      ) : null}
      {level === 'low' ? (
        <Callout tone="info" title="This is your last credit">
          It is only used when you start marking, and it comes back if marking fails.
        </Callout>
      ) : null}
      {credits.videoCredits > 0 ? <p className="v2s-tabular">Video credits: {credits.videoCredits}</p> : null}
      {credits.aiCredits ? <p className="v2s-tabular">AI credits: {credits.aiCredits}</p> : null}
      {credits.trialCredits && credits.trialEndsAt ? (
        <p className="text-step--1 text-ink-soft" data-testid="trial-note">
          {credits.trialCredits} of these are your free trial, for videos and note questions. Use them by{' '}
          {new Date(credits.trialEndsAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}.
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
