'use client';

import { useEffect, useState } from 'react';
import { useI18n } from '@/i18n';
import { uploadService } from '@/services/uploadService';

/** A cropped picture in a note. Its address is signed and short-lived, so it is asked for again if it stops working. */
export default function NoteImage({ fileId, caption, onCaption }: { fileId: string; caption: string; onCaption: (c: string) => void }) {
  const { t } = useI18n();
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [tries, setTries] = useState(0);

  useEffect(() => {
    let live = true;
    uploadService.getUrl(fileId).then(
      (u) => live && setUrl(u.url),
      () => live && setFailed(true),
    );
    return () => { live = false; };
  }, [fileId, tries]);

  return (
    <div className="flex flex-col gap-2">
      {failed ? (
        <p role="alert" className="m-0 text-step-0 text-negative">{t('crop.imageFailed')}</p>
      ) : url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt={caption || t('crop.alt')} onError={() => (tries < 1 ? setTries(tries + 1) : setFailed(true))} className="mx-auto block max-h-[70vh] max-w-full rounded-t-md border border-line" />
      ) : (
        <p role="status" className="m-0 text-step-0 text-ink-soft">{t('notes.loading')}</p>
      )}
      <input aria-label={t('crop.caption')} placeholder={t('crop.captionPlaceholder')} maxLength={200} value={caption} onChange={(e) => onCaption(e.target.value)} className="v2-focus min-h-[44px] w-full rounded-t-md border border-line bg-surface-raised px-3 text-step-0 text-ink" />
    </div>
  );
}
