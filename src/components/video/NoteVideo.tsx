'use client';

import { useCallback, useEffect, useState } from 'react';
import { useI18n } from '@/i18n';
import { explanationService, saveVoice, savedVoice, type Estimate, type Explanation, type VideoItem } from '@/services/explanationService';
import { Button } from '@/ui/v2/Button';
import VoicePicker from './VoicePicker';
import WatchVideo from './WatchVideo';
import VideoShelf from './VideoShelf';

/** Turns the saved note (its typed text and questions) into a narrated video, paid with credits. */
export default function NoteVideo({ noteId, saved, hasText }: { noteId: string; saved: boolean; hasText: boolean }) {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [made, setMade] = useState<Explanation | null>(null);
  const [voice, setVoice] = useState('Sulafat');
  useEffect(() => setVoice(savedVoice()), []);
  const [fresh, setFresh] = useState(false);
  const [shelf, setShelf] = useState<VideoItem[]>([]);
  const loadShelf = useCallback(() => explanationService.noteAll(noteId).then(setShelf, () => undefined), [noteId]);
  useEffect(() => { void loadShelf(); }, [loadShelf]);
  const [price, setPrice] = useState<Estimate | null>(null);

  const ask = useCallback(() => explanationService.noteEstimate(noteId).then(setPrice, () => setPrice(null)), [noteId]);
  useEffect(() => {
    if (saved && hasText) void ask();
  }, [saved, hasText, ask]);
  const short = price !== null && price.balance < price.credits;

  const make = async () => {
    setBusy(true);
    setError('');
    try {
      setMade(await explanationService.noteCreate(noteId, voice, price?.holdCredits));
      setFresh(true);
      void ask();
      void loadShelf();
    } catch (e) {
      setError(e instanceof Error ? e.message : '');
      void ask();
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="mt-4 flex flex-col gap-2 border-t border-line pt-3" aria-label={t('video.fromNote')}>
      {made && fresh ? <WatchVideo key={made.id} explanation={made} fresh /> : null}
      <VideoShelf items={shelf} onChanged={loadShelf} />
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="secondary" onClick={make} disabled={busy || short || !saved || !hasText}>
          {busy ? t('video.making') : made || shelf.length > 0 ? t('video.again') : t('video.fromNote')}
        </Button>
        <VoicePicker value={voice} onChange={(v) => { setVoice(v); saveVoice(v); }} />
      </div>
      {!hasText ? <p className="m-0 text-step--1 text-ink-soft">{t('video.noteNeedsText')}</p> : !saved ? <p className="m-0 text-step--1 text-ink-soft">{t('video.noteSaveFirst')}</p> : null}
      {price && saved && hasText ? (
        <p className="m-0 text-step--1 text-ink-soft">
          {short ? t('video.notEnough', { hold: price.credits, balance: price.balance }) : t('video.cost', { n: price.credits, max: price.holdCredits, balance: price.balance })}
        </p>
      ) : null}
      {fresh && made?.creditsCharged !== undefined ? <p className="m-0 text-step--1 text-ink-soft" role="status">{t('video.used', { n: made.creditsCharged })}</p> : null}
      {error ? <p role="alert" className="m-0 text-step-0 text-negative">{t('video.failed', { reason: error })}</p> : null}
    </section>
  );
}
