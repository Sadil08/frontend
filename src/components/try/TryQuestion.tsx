'use client';

import { useEffect, useRef, useState } from 'react';
import { Button, ButtonLink, Card, Callout } from '@/ui/v2';
import CaptchaBox from '@/components/CaptchaBox';
import { useCaptchaReady } from '@/services/captcha';
import { countTry, tryService, type TryPage, type TryResult } from '@/services/tryService';

const MAX = 1000;
const SYMBOLS = ['²', '³', '√', '≤', '≥', '<', '>', '−', '±', '°', 'π', 'θ', '/'];

const SIGN_UP = '/register';

/** The server's own words for a refusal (they are written for the visitor); anything else gets a plain line. */
function reasonOf(e: unknown): string {
  const r = (e as { response?: { status?: number; data?: { message?: string; error?: string } } }).response;
  const said = r?.data?.message ?? r?.data?.error;
  if (r?.status && [400, 403, 429, 503].includes(r.status) && said && said.includes(' ')) return said;
  if (r?.status === 429) return 'Too many tries. Please wait a minute, or sign in to mark a whole paper free.';
  return 'We could not mark that just now. Please try again.';
}

export default function TryQuestion() {
  const [page, setPage] = useState<TryPage | null>(null);
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState('');
  const [result, setResult] = useState<TryResult | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLTextAreaElement>(null);
  const outcome = useRef<HTMLDivElement>(null);
  const captchaReady = useCaptchaReady();

  useEffect(() => {
    let gone = false;
    tryService.page().then((p) => { if (!gone) setPage(p); });
    return () => { gone = true; };
  }, []);

  useEffect(() => { if (result) outcome.current?.focus(); }, [result]);

  if (!page) return <p className="text-step-0 text-ink-soft" role="status">Loading the question…</p>;

  if (!page.enabled || page.questions.length === 0) {
    return (
      <Card className="flex flex-col items-start gap-3 p-5">
        <p className="text-step-0 text-ink">Trying a question without signing in is not open at the moment. You can still mark a whole paper free.</p>
        <ButtonLink href={SIGN_UP} size="lg">Mark my first paper free</ButtonLink>
      </Card>
    );
  }

  const q = page.questions[index % page.questions.length];

  const insert = (symbol: string) => {
    const el = box.current;
    const from = el?.selectionStart ?? answer.length;
    const to = el?.selectionEnd ?? answer.length;
    setAnswer((answer.slice(0, from) + symbol + answer.slice(to)).slice(0, MAX));
    requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(from + symbol.length, from + symbol.length); });
  };

  const another = () => {
    setIndex(index + 1);
    setAnswer('');
    setResult(null);
    setError('');
  };

  const send = async () => {
    setError('');
    setResult(null);
    setBusy(true);
    try {
      setResult(await tryService.mark(q.id, answer));
      countTry('try_marked');
    } catch (e) {
      setError(reasonOf(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <Card className="flex flex-col gap-4 p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-serif text-step-2 font-bold text-ink">{q.topic}</h2>
          <p className="text-step--1 font-semibold text-ink-soft">{q.marks} marks</p>
        </div>
        <p className="text-step-1 text-ink">{q.text}</p>
        <label htmlFor="try-answer" className="text-step-0 font-semibold text-ink">Your working, one step on each line</label>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Maths symbols">
          {SYMBOLS.map((s) => (
            <Button key={s} variant="secondary" className="min-w-[44px]" onClick={() => insert(s)} aria-label={`Insert ${s}`}>{s}</Button>
          ))}
        </div>
        <textarea
          id="try-answer"
          ref={box}
          value={answer}
          onChange={(e) => setAnswer(e.target.value)}
          maxLength={MAX}
          rows={7}
          spellCheck={false}
          autoCapitalize="off"
          placeholder={'Type your first step, then press Enter for the next one.\nUse x^2 or the buttons above.'}
          className="v2-focus w-full rounded-t-md border border-line-strong bg-surface-raised p-3 font-mono text-step-0 text-ink"
        />
        <CaptchaBox />
        <div className="flex flex-wrap gap-3">
          <Button size="lg" onClick={send} loading={busy} loadingLabel="Marking, about 20 seconds" disabled={!answer.trim() || !captchaReady}>Mark it</Button>
          <Button size="lg" variant="quiet" onClick={another} disabled={busy}>Try another question</Button>
        </div>
        <p className="text-step--1 text-ink-soft">No account needed. AI does the marking and can be wrong. We do not save what you type.</p>
        {error ? <div role="alert"><Callout tone="caution">{error}</Callout></div> : null}
      </Card>

      {result ? (
        <div ref={outcome} tabIndex={-1} className="v2-focus">
          <Card className="flex flex-col gap-4 p-5">
            <h2 className="font-serif text-step-3 font-bold text-ink">{result.awarded} / {result.max} marks</h2>
            <ol className="flex list-none flex-col gap-1 p-0" aria-label="Your working">
              {result.lines.map((line, i) => (
                <li key={i} className="flex gap-3 font-mono text-step-0 text-ink"><span className="w-6 shrink-0 text-right text-ink-soft">{i + 1}</span><span className="[overflow-wrap:anywhere]">{line}</span></li>
              ))}
            </ol>
            <ul className="flex list-none flex-col gap-2 p-0" aria-label="Why each mark was given or lost">
              {result.reasons.map((reason, i) => (
                <li key={i} className="rounded-t-md border border-line p-3 text-step-0 text-ink">
                  {reason}
                  {result.evidence[i] ? <span className="text-step--1 text-ink-soft"> (line {result.evidence[i]})</span> : null}
                </li>
              ))}
            </ul>
            {result.feedback ? <p className="text-step-0 text-ink">{result.feedback}</p> : null}
            <div className="flex flex-col items-start gap-2 border-t border-line pt-4">
              <p className="text-step-1 font-semibold text-ink">Now try it on a whole past paper, in your own handwriting.</p>
              <ButtonLink href={SIGN_UP} size="lg" onClick={() => countTry('try_signup_click')}>Mark my first paper free</ButtonLink>
              <p className="text-step--1 text-ink-soft">Free with Google sign-in. No card needed.</p>
            </div>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
