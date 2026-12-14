'use client';

import { useState } from 'react';
import { useI18n } from '@/i18n';
import { explanationService, type Explanation } from '@/services/explanationService';
import { Button } from '@/ui/v2/Button';
import ExplanationPlayer from './ExplanationPlayer';

/** Under a question in a note: choose whether the AI may read the note, then make and play an explanation. */
export default function ExplainQuestion({ paperId, questionId, notes }: { paperId: number; questionId: number; notes: string }) {
  const { t } = useI18n();
  const [include, setInclude] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [made, setMade] = useState<Explanation | null>(null);

  const make = async () => {
    setBusy(true);
    setError('');
    try {
      setMade(await explanationService.create({ paperId, questionId, notes: include ? notes.slice(0, 4000) : undefined }));
    } catch (e) {
      setError(e instanceof Error ? e.message : '');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="secondary" onClick={make} disabled={busy}>{busy ? t('video.making') : t('video.explain')}</Button>
        {notes.trim() ? (
          <label className="inline-flex min-h-[44px] items-center gap-2 text-step-0 text-ink">
            <input type="checkbox" checked={include} onChange={(e) => setInclude(e.target.checked)} />
            {t('video.includeNotes')}
          </label>
        ) : null}
      </div>
      {error ? <p role="alert" className="m-0 text-step-0 text-negative">{t('video.failed', { reason: error })}</p> : null}
      {made ? <ExplanationPlayer key={made.id} explanation={made} /> : null}
    </div>
  );
}
