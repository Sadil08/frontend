'use client';

import { useCallback, useEffect, useState } from 'react';
import { useI18n } from '@/i18n';
import { explanationService, saveVoice, savedVoice, type Estimate, type Explanation } from '@/services/explanationService';
import { Button } from '@/ui/v2/Button';
import VoicePicker from './VoicePicker';
import WatchVideo from './WatchVideo';

/** Turns the saved note (its typed text and questions) into a narrated video, paid in AI credits. */
export default function NoteVideo({ noteId, saved, hasText }: { noteId: string; saved: boolean; hasText: boolean }) {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [made, setMade] = useState<Explanation | null>(null);
  const [voice, setVoice] = useState('Sulafat');
  useEffect(() => setVoice(savedVoice()), []);
  const [fresh, setFresh] = useState(false);
  const [price, setPrice] = useState<Estimate | null>(null);

  const ask = useCallback(() => explanationService.noteEstimate(noteId).then(setPrice, () => setPrice(null)), [noteId]);
  useEffect(() => {
    if (saved && hasText) void ask();
  }, [saved, hasText, ask]);
  useEffect(() => {
    let gone = false;
    explanationService.noteLatest(noteId).then((e) => { if (!gone && e) setMade((now) => now ?? e); }, () => undefined);
    return () => { gone = true; };
  }, [noteId]);
  const short = price !== null && price.balance < price.holdCredits;

  const make = async () => {
    setBusy(true);
    setError('');
    try {
      setMade(await explanationService.noteCreate(noteId, voice, price?.holdCredits));
      setFresh(true);
      void ask();
    } catch (e) {
      setError(e instanceof Error ? e.message : '');
      void ask();
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="mt-4 flex flex-col gap-2 border-t border-line pt-3" aria-label={t('video.fromNote')}>
      {made ? <WatchVideo key={made.id} explanation={made} fresh={fresh} /> : null}
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="secondary" onClick={make} disabled={busy || short || !saved || !hasText}>
          {busy ? t('video.making') : made ? t('video.again') : t('video.fromNote')}
        </Button>
        <VoicePicker value={voice} onChange={(v) => { setVoice(v); saveVoice(v); }} />
      </div>
      {!hasText ? <p className="m-0 text-step--1 text-ink-soft">{t('video.noteNeedsText')}</p> : !saved ? <p className="m-0 text-step--1 text-ink-soft">{t('video.noteSaveFirst')}</p> : null}
      {price && saved && hasText ? (
        <p className="m-0 text-step--1 text-ink-soft">
          {short ? t('video.notEnough', { hold: price.holdCredits, balance: price.balance }) : t('video.cost', { n: price.credits, max: price.holdCredits, balance: price.balance })}
        </p>
      ) : null}
      {fresh && made?.creditsCharged !== undefined ? <p className="m-0 text-step--1 text-ink-soft" role="status">{t('video.used', { n: made.creditsCharged })}</p> : null}
      {error ? <p role="alert" className="m-0 text-step-0 text-negative">{t('video.failed', { reason: error })}</p> : null}
    </section>
  );
}
