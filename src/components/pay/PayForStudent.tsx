'use client';

import { useEffect, useState } from 'react';
import { paymentService, type PayOffer } from '@/services/paymentService';
import { money } from '@/services/pricingService';
import { Button, Callout, Card } from '@/ui/v2';

const POLL_MS = 3000;
const MAX_POLLS = 10;

/** What a parent sees: who it is for, what they get, the price, and one button. No account. */
export default function PayForStudent({ token }: { token: string }) {
  const [offer, setOffer] = useState<PayOffer | null>(null);
  const [missing, setMissing] = useState(false);
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const [returned, setReturned] = useState(false);

  useEffect(() => {
    // Back from PayHere: its notice to our server may arrive a few seconds after the browser does.
    const back = new URLSearchParams(window.location.search).has('returned');
    setReturned(back);
    let stopped = false;
    let polls = 0;
    const load = async () => {
      try {
        const next = await paymentService.payOffer(token);
        if (stopped) return;
        setOffer(next);
        polls += 1;
        if (back && next.status === 'OPEN' && polls < MAX_POLLS) setTimeout(load, POLL_MS);
      } catch {
        if (!stopped) setMissing(true);
      }
    };
    void load();
    return () => {
      stopped = true;
    };
  }, [token]);

  async function pay(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setProblem('');
    try {
      await paymentService.payByLink(token, email.trim());
    } catch (e: any) {
      setProblem(e?.response?.data?.error || e?.response?.data?.message || 'Could not open the payment page. Check the email address and try again.');
      setBusy(false);
    }
  }

  return (
    <main className="v2-app">
      <div className="mx-auto flex max-w-md flex-col gap-4 px-4 py-10">
        {missing ? (
          <Callout tone="caution" title="This link does not work">Ask the student to send you a new one.</Callout>
        ) : !offer ? (
          <p role="status" className="text-ink-soft">Loading...</p>
        ) : offer.status === 'PAID' ? (
          <Callout tone="positive" title="Paid. Thank you.">The credits are in {offer.student}&apos;s account.</Callout>
        ) : offer.status === 'EXPIRED' ? (
          <Callout tone="caution" title="This link has expired">Ask {offer.student} to send you a new one.</Callout>
        ) : (
          <>
            <h1 className="font-serif text-step-3 font-bold text-ink">{offer.student} asked you to pay for their maths marking</h1>
            {returned ? <Callout tone="info" title="Waiting for the payment to be confirmed">If you paid, this page updates shortly. Do not pay twice.</Callout> : null}
            <Card className="flex flex-col gap-1 p-5">
              <h2 className="font-serif text-step-2 font-semibold text-ink">{offer.pack}</h2>
              <p className="font-serif text-step-4 font-bold tabular-nums text-ink">{money(offer)}</p>
              <p className="text-ink">
                {offer.credits} credits{offer.validMonths ? `, to use within ${offer.validMonths} months` : ', which do not expire'}.
              </p>
              <p className="text-ink-soft">One payment. No subscription. Ediwell marks past papers with AI, which can be wrong.</p>
            </Card>
            <form onSubmit={pay} className="flex flex-col gap-3">
              <label className="font-semibold text-ink" htmlFor="payer-email">Your email, for the receipt</label>
              <input id="payer-email" type="email" required maxLength={200} value={email} onChange={(e) => setEmail(e.target.value)}
                className="v2-focus min-h-[48px] rounded-md border border-line-strong bg-surface-raised px-3 text-ink" autoComplete="email" />
              {problem ? <Callout tone="pen" title="Payment did not start">{problem}</Callout> : null}
              <Button type="submit" loading={busy} loadingLabel="Opening PayHere">Pay with card</Button>
              <p className="text-step--1 text-ink-soft">
                You enter your card on PayHere&apos;s secure page, never here. <a className="underline" href="/refunds">Refunds</a>
              </p>
            </form>
          </>
        )}
      </div>
    </main>
  );
}
