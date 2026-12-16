'use client';

import { useCallback, useEffect, useState } from 'react';
import { useI18n } from '@/i18n';
import { explanationService, saveVoice, savedVoice, type Estimate, type Explanation } from '@/services/explanationService';
import { Button } from '@/ui/v2/Button';
import VoicePicker from './VoicePicker';
import WatchVideo from './WatchVideo';

/**
 * Under a question in a note: choose whether the AI may read the note, then make and play an explanation.
 * With {@code jobId} (on a marked result) the video walks through this student's own answer and what it lost.
 */
export default function ExplainQuestion({ paperId, questionId, notes, jobId }: { paperId: number; questionId: number; notes: string; jobId?: string }) {
  const { t } = useI18n();
  const [include, setInclude] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [made, setMade] = useState<Explanation | null>(null);
  const [voice, setVoice] = useState('Sulafat');
  useEffect(() => setVoice(savedVoice()), []);
  const [fresh, setFresh] = useState(false); // only a video made just now says what it cost

  const [price, setPrice] = useState<Estimate | null>(null);
  const body = useCallback(
    () => ({ paperId, questionId, notes: include && !jobId ? notes.slice(0, 4000) : undefined, jobId }),
    [paperId, questionId, include, notes, jobId],
  );
  // The price is asked again when what would be sent changes; a student typing does not ask on every key.
  const size = include ? Math.ceil(Math.min(notes.length, 4000) / 500) : 0;
  const ask = useCallback(() => explanationService.estimate(body()).then(setPrice, () => setPrice(null)), [body]);
  useEffect(() => {
    void ask();
  }, [paperId, questionId, size]); // eslint-disable-line react-hooks/exhaustive-deps
  // A video made before is still here after a reload, and playing it again costs nothing.
  useEffect(() => {
    let gone = false;
    explanationService.latest(paperId, questionId, jobId).then((e) => { if (!gone && e) setMade((now) => now ?? e); }, () => undefined);
    return () => { gone = true; };
  }, [paperId, questionId, jobId]);
  const short = price !== null && price.balance < price.holdCredits;

  const make = async () => {
    setBusy(true);
    setError('');
    try {
      setMade(await explanationService.create({ ...body(), voice, maxCredits: price?.holdCredits }));
      setFresh(true);
      void ask();
    } catch (e) {
      setError(e instanceof Error ? e.message : '');
      void ask(); // the price on screen may be the thing that was wrong
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      {made ? <WatchVideo key={made.id} explanation={made} fresh={fresh} /> : null}
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="secondary" onClick={make} disabled={busy || short}>{busy ? t('video.making') : made ? t('video.again') : jobId ? t('video.mistake') : t('video.explain')}</Button>
        <VoicePicker value={voice} onChange={(v) => { setVoice(v); saveVoice(v); }} />
        {notes.trim() && !jobId ? (
          <label className="inline-flex min-h-[44px] items-center gap-2 text-step-0 text-ink">
            <input type="checkbox" checked={include} onChange={(e) => setInclude(e.target.checked)} />
            {t('video.includeNotes')}
          </label>
        ) : null}
      </div>
      {price ? (
        <p className="m-0 text-step--1 text-ink-soft">
          {short
            ? t('video.notEnough', { hold: price.holdCredits, balance: price.balance })
            : t('video.cost', { n: price.credits, max: price.holdCredits, balance: price.balance })}
        </p>
      ) : null}
      {fresh && made?.creditsCharged !== undefined ? <p className="m-0 text-step--1 text-ink-soft" role="status">{t('video.used', { n: made.creditsCharged })}</p> : null}
      {error ? <p role="alert" className="m-0 text-step-0 text-negative">{t('video.failed', { reason: error })}</p> : null}
    </div>
  );
}
