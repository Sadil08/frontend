'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import MathText from '@/components/workspace/MathText';
import { useI18n } from '@/i18n';
import { NotFoundError } from '@/services/apiErrors';
import { noteChatService, type ChatEstimate, type ChatMessage } from '@/services/noteChatService';
import type { NoteBlock } from '@/services/noteService';
import { Button } from '@/ui/v2/Button';

const MAX_QUESTION = 1000;

/** What a part of the note is, so the student can recognise it in the list. */
function partName(b: NoteBlock, t: ReturnType<typeof useI18n>['t']): string {
  if (b.type === 'TEXT') return b.text.trim().slice(0, 40) || t('notes.textLabel');
  if (b.type === 'INK') return t('notes.inkLabel');
  if (b.type === 'IMAGE') return t('crop.chatPart');
  return t('notes.questionLabel', { label: b.label ?? '' });
}

/**
 * Ask about this note. The server reads the saved note, so asking waits until it is saved.
 * The price is shown before anything is sent; a failure charges nothing.
 */
export default function NoteChat({ noteId, blocks, saved }: { noteId: string; blocks: NoteBlock[]; saved: boolean }) {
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

  const short = price !== null && price.balance < price.holdCredits;
  const ready = saved && !busy && !short && !problem && ids !== '' && question.trim() !== '';

  const ask = async () => {
    setBusy(true);
    setError('');
    try {
      const made = await noteChatService.ask(noteId, { question: question.trim(), blockIds: everything ? undefined : chosen });
      setMessages((m) => [...m, made.message]);
      setQuestion('');
      priceNow();
    } catch (e) {
      setError(e instanceof Error ? e.message : '');
    } finally {
      setBusy(false);
    }
  };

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
      <ol aria-live="polite" className="m-0 flex list-none flex-col gap-4 p-0">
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
                  </li>
                ))}
              </ul>
            ) : null}
            {m.followUp ? <div className="break-words text-step-0 text-ink"><MathText text={m.followUp} /></div> : null}
            <p className="m-0 text-step--1 text-ink-soft">{t('video.used', { n: m.creditsCharged })} {t('video.aiWarning')}</p>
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
      <Button onClick={ask} disabled={!ready}>{busy ? t('chat.thinking') : t('chat.ask')}</Button>
      <p role="status" className="m-0 text-step--1 text-ink-soft">
        {!saved
          ? t('chat.saving')
          : problem
            ? problem
            : price
              ? short
                ? t('video.notEnough', { hold: price.holdCredits, balance: price.balance })
                : t('video.cost', { n: price.credits, balance: price.balance })
              : ''}
      </p>
      {error ? <p role="alert" className="m-0 text-step-0 text-negative">{error}</p> : null}
    </section>
  );
}
