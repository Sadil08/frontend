'use client';

import { useState } from 'react';
import MathText from '@/components/workspace/MathText';
import { Button } from '@/ui/v2/Button';
import { NotFoundError } from '@/services/apiErrors';
import { noteChatService, type ChatEstimate, type ChatMessage } from '@/services/noteChatService';

/** What every page check asks. Fixed, so the answer is always the same kind of thing: right, wrong, missing. */
export const CHECK_QUESTION =
  'Read my handwriting and typed notes on this page. Compare them with the question and its mark scheme. Say what is right, ' +
  'then list anything wrong or missing: quote the line and explain the correction.';

type Step = { kind: 'idle' } | { kind: 'pricing' } | { kind: 'priced'; price: ChatEstimate } | { kind: 'asking' } | { kind: 'done'; message: ChatMessage } | { kind: 'off' } | { kind: 'failed'; text: string };

/**
 * "Check my notes" for one page: the AI reads the handwriting and the typed text, compares it with the question, and
 * answers with what is right and the lines that are wrong, each with the correction. The price is shown first and the
 * student confirms. It never changes the writing. The notes must be saved first, because the server reads the saved copy.
 */
export default function PageCheck({ noteId, blockIds, saved }: { noteId: string; blockIds: string[]; saved: boolean }) {
  const [step, setStep] = useState<Step>({ kind: 'idle' });

  async function price() {
    setStep({ kind: 'pricing' });
    try {
      setStep({ kind: 'priced', price: await noteChatService.estimate(noteId, { question: CHECK_QUESTION, blockIds }) });
    } catch (e) {
      setStep(e instanceof NotFoundError ? { kind: 'off' } : { kind: 'failed', text: e instanceof Error ? e.message : 'We could not price that.' });
    }
  }

  async function check(p: ChatEstimate) {
    setStep({ kind: 'asking' });
    try {
      const made = await noteChatService.ask(noteId, { question: CHECK_QUESTION, blockIds, maxCredits: p.holdCredits });
      setStep({ kind: 'done', message: made.message });
    } catch (e) {
      setStep({ kind: 'failed', text: e instanceof Error ? e.message : 'The check did not finish. You were not charged.' });
    }
  }

  return (
    <section aria-label="Check this page with AI" data-testid="page-check" className="flex flex-col gap-2 rounded-t-md border border-line bg-surface-raised p-3">
      {step.kind === 'idle' || step.kind === 'pricing' ? (
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="secondary" onClick={price} disabled={!saved || step.kind === 'pricing'}>
            {step.kind === 'pricing' ? 'Working out the price…' : 'Check this page with AI'}
          </Button>
          <p className="m-0 text-step--1 text-ink-soft">{saved ? 'The AI reads this page and tells you what is right and what to fix. You see the price first.' : 'Saving your page first…'}</p>
        </div>
      ) : null}

      {step.kind === 'priced' ? (
        <div className="flex flex-col items-start gap-2">
          <p className="m-0 text-step-0 text-ink">
            Checking this page costs about {step.price.credits} credits. You have {step.price.balance}.
          </p>
          {step.price.balance < step.price.credits ? (
            <p role="alert" className="m-0 text-step-0 text-negative">You do not have enough credits for this yet.</p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => check(step.price)} disabled={step.price.balance < step.price.credits}>Check this page</Button>
            <Button variant="secondary" onClick={() => setStep({ kind: 'idle' })}>Not now</Button>
          </div>
        </div>
      ) : null}

      {step.kind === 'asking' ? <p role="status" className="m-0 text-step-0 text-ink-soft">Reading your page and checking it. This can take a minute.</p> : null}

      {step.kind === 'off' ? (
        <div className="flex flex-col items-start gap-2">
          <p className="m-0 text-step-0 text-ink-soft">Checking notes with AI is not switched on yet.</p>
          <Button variant="secondary" onClick={() => setStep({ kind: 'idle' })}>Close</Button>
        </div>
      ) : null}

      {step.kind === 'failed' ? (
        <div className="flex flex-col items-start gap-2">
          <p role="alert" className="m-0 text-step-0 text-negative">{step.text}</p>
          <Button variant="secondary" onClick={() => setStep({ kind: 'idle' })}>Try again</Button>
        </div>
      ) : null}

      {step.kind === 'done' ? (
        <div className="flex flex-col gap-3" data-testid="page-check-result">
          <h3 className="m-0 text-step-0 font-semibold text-ink">Checked</h3>
          <div className="break-words text-step-0 text-ink"><MathText text={step.message.answer} /></div>
          {step.message.mistakes.length > 0 ? (
            <ul className="m-0 flex list-none flex-col gap-2 p-0" aria-label="Lines to fix">
              {step.message.mistakes.map((m, i) => (
                <li key={i} className="rounded-t-md border border-line bg-paper p-2">
                  {m.quote ? <p className="m-0 break-words text-step--1 font-semibold text-ink-soft"><MathText text={m.quote} /></p> : null}
                  <p className="m-0 mt-1 break-words text-step-0 text-ink"><MathText text={m.why} /></p>
                </li>
              ))}
            </ul>
          ) : null}
          {step.message.followUp ? <p className="m-0 break-words text-step-0 text-ink-soft"><MathText text={step.message.followUp} /></p> : null}
          <p className="m-0 text-step--1 text-ink-soft">This check cost {step.message.creditsCharged} credits. The AI can be wrong: check it against your own working.</p>
          <Button variant="secondary" onClick={() => setStep({ kind: 'idle' })} className="self-start">Check again</Button>
        </div>
      ) : null}
    </section>
  );
}
