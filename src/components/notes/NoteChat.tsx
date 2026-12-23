'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import MathText from '@/components/workspace/MathText';
import { useI18n } from '@/i18n';
import { NotFoundError } from '@/services/apiErrors';
import { noteChatService, type ChatEstimate, type ChatMessage } from '@/services/noteChatService';
import type { NoteBlock, NoteResult } from '@/services/noteService';
import { Button } from '@/ui/v2/Button';

const MAX_QUESTION = 1000;
/** "Check as I write": quiet for this long after the note is saved, then at most this many checks per visit. */
export const AUTO_DELAY_MS = 8000;
export const AUTO_MAX = 5;

/** What a part of the note is, so the student can recognise it in the list. */
function partName(b: NoteBlock, t: ReturnType<typeof useI18n>['t']): string {
  if (b.type === 'TEXT') return b.text.trim().slice(0, 40) || t('notes.textLabel');
  if (b.type === 'INK') return t('notes.inkLabel');
  if (b.type === 'IMAGE') return t('crop.chatPart');
  if (b.type === 'PAGE') return 'Page break';
  return t('notes.questionLabel', { label: b.label ?? '' });
}

/** What marking found for the question a mistake is about: the lost-mark reasons (the scheme lines) and the marked paper. */
function SchemeLine({ r }: { r: NoteResult | undefined }) {
  const { t } = useI18n();
  if (!r) return null;
  return (
    <div className="mt-1 rounded-t-md bg-paper p-2 text-step--1 text-ink">
      <p className="m-0 font-semibold">{t('chat.marked', { a: r.awarded, m: r.max })}</p>
      {r.reasons.length ? <ul className="m-0 mt-1 list-disc pl-5">{r.reasons.map((x, k) => <li key={k}>{x}</li>)}</ul> : null}
      <Link href={`/jobs/${r.jobId}`} className="v2-focus inline-flex min-h-[44px] items-center font-semibold text-accent underline underline-offset-2">{t('chat.seeScheme')}</Link>
    </div>
  );
}

/**
 * Ask about this note. The server reads the saved note, so asking waits until it is saved.
 * The price is shown before anything is sent; a failure charges nothing.
 */
export default function NoteChat({ noteId, blocks, saved, results = {} }: { noteId: string; blocks: NoteBlock[]; saved: boolean; results?: Record<string, NoteResult> }) {
  const { t } = useI18n();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [question, setQuestion] = useState('');
  const [skipped, setSkipped] = useState<ReadonlySet<string>>(new Set());
  const [price, setPrice] = useState<ChatEstimate | null>(null);
  const [problem, setProblem] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [off, setOff] = useState(false);
  const [reporting, setReporting] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [reported, setReported] = useState<ReadonlySet<string>>(new Set());
  const [auto, setAuto] = useState(false);
  const [autoUsed, setAutoUsed] = useState(0);
  const [autoNote, setAutoNote] = useState('');
  /** the typed text each part had when "check as I write" was last up to date */
  const baseline = useRef<Record<string, string>>({});
  const busyRef = useRef(false);
  const thread = useRef<HTMLOListElement>(null);
  // The conversation scrolls in its own box; show the newest answer.
  useEffect(() => {
    const el = thread.current;
    const last = el?.lastElementChild as HTMLElement | null;
    if (el && last) el.scrollTop += last.getBoundingClientRect().top - el.getBoundingClientRect().top;
  }, [messages.length]);

  const load = useCallback(() => {
    setLoadFailed(false);
    noteChatService.list(noteId).then(
      (c) => setMessages(c.messages),
      (e) => (e instanceof NotFoundError ? setOff(true) : setLoadFailed(true)),
    );
  }, [noteId]);
  useEffect(load, [load]);

  const chosen = blocks.filter((b) => !skipped.has(b.id)).map((b) => b.id);
  const everything = chosen.length === blocks.length;
  const ids = chosen.join(',');
  const asked = useRef(0);
  const priceNow = useCallback(() => {
    const mine = ++asked.current;
    if (!ids) {
      setPrice(null);
      setProblem('');
      return;
    }
    noteChatService.estimate(noteId, { question: '', blockIds: everything ? undefined : ids.split(',') }).then(
      (p) => {
        if (mine !== asked.current) return;
        setPrice(p);
        setProblem('');
      },
      (e) => {
        if (mine !== asked.current) return;
        setPrice(null);
        setProblem(e instanceof Error ? e.message : '');
      },
    );
  }, [noteId, ids, everything]);
  // Asked again once each change to the note has been saved.
  useEffect(() => {
    if (saved) priceNow();
  }, [saved, priceNow]);

  const short = price !== null && price.balance < price.credits;
  const ready = saved && !busy && !short && !problem && ids !== '' && question.trim() !== '';

  const ask = async () => {
    setBusy(true);
    busyRef.current = true;
    setError('');
    try {
      const made = await noteChatService.ask(noteId, { question: question.trim(), blockIds: everything ? undefined : chosen, maxCredits: price?.holdCredits });
      setMessages((m) => [...m, made.message]);
      setQuestion('');
      priceNow();
    } catch (e) {
      setError(e instanceof Error ? e.message : '');
      priceNow();
    } finally {
      setBusy(false);
      busyRef.current = false;
    }
  };

  const sendReport = async (id: string) => {
    try {
      await noteChatService.report(noteId, id, reason.trim());
      setReported((r) => new Set(r).add(id));
      setReporting(null);
      setReason('');
    } catch (e) {
      setError(e instanceof Error ? e.message : '');
    }
  };

  // "Check as I write": only typed parts, only after the note has saved and gone quiet, only what changed, a few times.
  const typed = blocks.filter((b): b is Extract<NoteBlock, { type: 'TEXT' }> => b.type === 'TEXT');
  const signature = typed.map((b) => `${b.id}:${b.text}`).join('\u0000');
  const turnAuto = (on: boolean) => {
    setAuto(on);
    setAutoNote('');
    baseline.current = Object.fromEntries(typed.map((b) => [b.id, b.text]));
  };
  useEffect(() => {
    if (!auto || !saved || autoUsed >= AUTO_MAX) return;
    const changed = typed.filter((b) => b.text.trim() !== '' && b.text !== baseline.current[b.id]);
    if (!changed.length) return;
    const timer = setTimeout(async () => {
      if (busyRef.current) return;
      const body = { question: t('chat.autoAsk'), blockIds: changed.map((b) => b.id), typing: true };
      busyRef.current = true;
      try {
        const p = await noteChatService.estimate(noteId, body);
        if (p.balance < p.credits) {
          setAuto(false);
          setAutoNote(t('chat.autoLow'));
          return;
        }
        const made = await noteChatService.ask(noteId, { ...body, maxCredits: p.holdCredits });
        baseline.current = Object.fromEntries(typed.map((b) => [b.id, b.text]));
        setMessages((m) => [...m, made.message]);
        setAutoUsed((n) => n + 1);
        priceNow();
      } catch (e) {
        setAuto(false);
        setAutoNote(e instanceof Error && e.message ? e.message : t('chat.autoStopped'));
      } finally {
        busyRef.current = false;
      }
    }, AUTO_DELAY_MS);
    return () => clearTimeout(timer);
    // t is not stable between renders; the note's text and saved state are what restart the wait
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto, saved, signature, autoUsed, noteId]);

  if (off) {
    return (
      <section aria-label={t('chat.title')} className="rounded-lg border border-line bg-surface-raised p-3">
        <h2 className="m-0 font-serif text-step-1 font-semibold text-ink">{t('chat.title')}</h2>
        <p className="m-0 mt-2 text-step-0 text-ink-soft">{t('chat.off')}</p>
      </section>
    );
  }

  return (
    <section aria-label={t('chat.title')} className="flex flex-col gap-3 rounded-t-lg border border-line bg-surface-raised p-3 lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto">
      <h2 className="m-0 font-serif text-step-1 font-semibold text-ink">{t('chat.title')}</h2>
      {loadFailed ? (
        <div role="alert" className="flex flex-col items-start gap-2">
          <p className="m-0 text-step-0 text-negative">{t('notes.loadFailed')}</p>
          <Button variant="secondary" onClick={load}>{t('notes.retry')}</Button>
        </div>
      ) : null}
      {messages.length === 0 ? <p className="m-0 text-step-0 text-ink-soft">{t('chat.intro')}</p> : null}
      <ol ref={thread} aria-live="polite" aria-label={t('chat.title')} tabIndex={messages.length ? 0 : undefined} className="v2-focus m-0 flex max-h-[50dvh] list-none flex-col gap-4 overflow-y-auto p-0">
        {messages.map((m) => (
          <li key={m.id} className="flex flex-col gap-2">
            <p className="m-0 break-words rounded-t-md bg-accent-soft p-2 text-step-0 font-semibold text-ink">{m.question}</p>
            <div className="break-words text-step-0 text-ink"><MathText text={m.answer} /></div>
            {m.mistakes.length ? (
              <ul className="m-0 flex list-none flex-col gap-2 p-0">
                {m.mistakes.map((x, i) => (
                  <li key={i} className="break-words rounded-t-md bg-caution-soft p-2 text-step-0 text-ink">
                    <span className="font-semibold">{x.part ? t('chat.checkPart', { n: x.part }) : t('chat.check')}</span>
                    {x.quote ? <> <MathText text={`“${x.quote}”`} /></> : null}
                    <div><MathText text={x.why} /></div>
                    <SchemeLine r={x.part ? results[blocks[x.part - 1]?.id] : undefined} />
                  </li>
                ))}
              </ul>
            ) : null}
            {m.followUp ? <div className="break-words text-step-0 text-ink"><MathText text={m.followUp} /></div> : null}
            <p className="m-0 text-step--1 text-ink-soft">{t('video.used', { n: m.creditsCharged })} {t('video.aiWarning')}</p>
            {reported.has(m.id) ? (
              <p role="status" className="m-0 text-step--1 text-ink-soft">{t('chat.reported')}</p>
            ) : reporting === m.id ? (
              <div className="flex flex-col gap-2">
                <p className="m-0 text-step--1 text-ink-soft">{t('chat.reportKept')}</p>
                <label className="flex flex-col gap-1 text-step--1 font-semibold text-ink">
                  {t('chat.reportWhy')}
                  <textarea value={reason} maxLength={500} rows={2} onChange={(e) => setReason(e.target.value)} className="v2-focus w-full resize-y rounded-t-md border border-line bg-paper p-2 text-step-0 font-normal text-ink" />
                </label>
                <div className="flex gap-2">
                  <Button variant="secondary" onClick={() => void sendReport(m.id)}>{t('chat.reportSend')}</Button>
                  <Button variant="quiet" onClick={() => setReporting(null)}>{t('chat.reportCancel')}</Button>
                </div>
              </div>
            ) : (
              <button type="button" onClick={() => { setReporting(m.id); setReason(''); }} className="v2-focus min-h-[44px] self-start rounded-t-md px-1 text-step--1 font-semibold text-accent underline underline-offset-2">{t('chat.report')}</button>
            )}
          </li>
        ))}
      </ol>

      <details>
        <summary className="v2-focus min-h-[44px] cursor-pointer py-2 text-step-0 font-semibold text-accent">{t('chat.choose', { n: chosen.length, total: blocks.length })}</summary>
        <ul className="m-0 list-none p-0">
          {blocks.map((b, i) => (
            <li key={b.id}>
              <label className="flex min-h-[44px] items-center gap-2 text-step-0 text-ink">
                <input
                  type="checkbox"
                  checked={!skipped.has(b.id)}
                  onChange={(e) => setSkipped((s) => {
                    const n = new Set(s);
                    if (e.target.checked) n.delete(b.id);
                    else n.add(b.id);
                    return n;
                  })}
                />
                <span className="min-w-0 break-words">{t('chat.part', { n: i + 1 })}: {partName(b, t)}</span>
              </label>
            </li>
          ))}
        </ul>
      </details>

      <label className="flex flex-col gap-1 text-step-0 font-semibold text-ink">
        {t('chat.question')}
        <textarea value={question} maxLength={MAX_QUESTION} rows={3} onChange={(e) => setQuestion(e.target.value)} className="v2-focus w-full resize-y rounded-t-md border border-line bg-paper p-2 text-step-0 font-normal text-ink" />
      </label>
      <Button variant="secondary" onClick={() => setQuestion(t('chat.checkAsk'))}>{t('chat.checkWorking')}</Button>
      <label className="flex min-h-[44px] items-center gap-2 text-step-0 text-ink">
        <input type="checkbox" checked={auto} disabled={autoUsed >= AUTO_MAX} onChange={(e) => turnAuto(e.target.checked)} />
        <span className="min-w-0">{t('chat.auto', { max: AUTO_MAX })}</span>
      </label>
      {auto ? <p role="status" className="m-0 text-step--1 text-ink-soft">{t('chat.autoOn', { used: autoUsed, max: AUTO_MAX })}</p> : null}
      {autoNote ? <p role="status" className="m-0 text-step--1 text-caution">{autoNote}</p> : null}
      <Button onClick={ask} disabled={!ready}>{busy ? t('chat.thinking') : t('chat.ask')}</Button>
      <p role="status" className="m-0 text-step--1 text-ink-soft">
        {!saved
          ? t('chat.saving')
          : problem
            ? problem
            : price
              ? short
                ? t('video.notEnough', { hold: price.credits, balance: price.balance })
                : t('video.cost', { n: price.credits, max: price.holdCredits, balance: price.balance })
              : ''}
      </p>
      {error ? <p role="alert" className="m-0 text-step-0 text-negative">{error}</p> : null}
    </section>
  );
}
