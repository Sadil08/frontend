'use client';

import { useEffect, useRef, useState } from 'react';
import { useI18n } from '@/i18n';
import { ApiError } from '@/services/apiErrors';
import { myPaperService } from '@/services/myPaperService';
import { uploadService } from '@/services/uploadService';
import type { MyPaperSummary } from '@/types/marking';
import { Button } from '@/ui/v2/Button';
import CropTool from './CropTool';

const ITEM = 'v2-focus v2-state flex min-h-[44px] w-full items-center rounded-t-md border border-line bg-surface-raised px-3 text-left text-step-0 text-ink hover:bg-surface-sunken';

interface Page {
  fileId: string;
  name: string;
}

/**
 * Add a cropped picture to a note: first the source (a photo from this device, or a photo page of one of the
 * student's own papers), then the crop, then the upload of only the cropped part. Calls onAdd with the stored file.
 */
export default function AddCrop({ onAdd, onClose }: { onAdd: (fileId: string) => void; onClose: () => void }) {
  const { t } = useI18n();
  const [src, setSrc] = useState<string | null>(null);
  const [papers, setPapers] = useState<MyPaperSummary[] | null>(null);
  const [paper, setPaper] = useState<MyPaperSummary | null>(null);
  const [pages, setPages] = useState<Page[] | null>(null);
  const [choosing, setChoosing] = useState(false);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  // Asked for once when the list is first wanted. `t` is a new function on every render, so it must not be a dependency.
  const say = useRef(t);
  say.current = t;
  useEffect(() => {
    if (!choosing) return;
    let live = true;
    myPaperService.list().then(
      (l) => live && setPapers(l),
      () => live && setError(say.current('notes.loadFailed')),
    );
    return () => { live = false; };
  }, [choosing]);
  // A picture picked from the device is shown from a local address, which is freed when it is no longer shown.
  useEffect(() => () => { if (src?.startsWith('blob:')) URL.revokeObjectURL(src); }, [src]);

  const openPaper = (p: MyPaperSummary) => {
    setPaper(p);
    setPages(null);
    myPaperService.get(String(p.id)).then(
      (d) => setPages(d.files.filter((f) => f.role === 'QUESTION_PAPER' && (f.contentType ?? '').startsWith('image/')).map((f, i) => ({ fileId: f.fileId, name: t('crop.page', { n: i + 1 }) }))),
      () => setError(t('notes.loadFailed')),
    );
  };
  const openPage = (p: Page) => {
    setError('');
    uploadService.getUrl(p.fileId).then((u) => setSrc(u.url), () => setError(t('notes.loadFailed')));
  };
  const picked = (f: File | undefined) => {
    if (!f) return;
    setError('');
    setSrc(URL.createObjectURL(f));
  };

  const send = async (file: File) => {
    setSending(true);
    setError('');
    try {
      const done = await uploadService.upload(file, 'NOTE_IMAGE');
      onAdd(done.fileId);
    } catch (e) {
      setError(e instanceof ApiError && e.status === 402 ? t('crop.storageFull') : (e as Error).message || t('crop.uploadFailed'));
      setSending(false);
    }
  };

  return (
    <section aria-label={t('crop.title')} className="flex flex-col gap-2 rounded-t-lg border border-line-strong bg-surface-sunken p-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="m-0 font-serif text-step-1 font-semibold text-ink">{t('crop.title')}</h2>
        <div className="flex gap-2">
          {!src && (choosing || paper) ? <Button variant="secondary" onClick={() => { setChoosing(false); setPaper(null); setPages(null); setError(''); }}>{t('crop.back')}</Button> : null}
          {!src ? <Button variant="secondary" onClick={onClose}>{t('notes.close')}</Button> : null}
        </div>
      </div>
      {error ? <p role="alert" className="m-0 text-step-0 text-negative">{error}</p> : null}
      {sending ? <p role="status" className="m-0 text-step-0 text-ink-soft">{t('crop.sending')}</p> : null}
      {src && !sending ? (
        <CropTool src={src} onCrop={send} onCancel={() => { setSrc(null); setError(''); }} />
      ) : null}
      {!src && !choosing ? (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          <li>
            <label className={`${ITEM} cursor-pointer`}>
              <span>{t('crop.fromDevice')}</span>
              <input type="file" accept="image/jpeg,image/png,image/webp" aria-label={t('crop.fromDevice')} className="v2-sr-only" onChange={(e) => picked(e.target.files?.[0])} />
            </label>
          </li>
          <li>
            <button type="button" className={ITEM} onClick={() => setChoosing(true)}>{t('crop.fromPaper')}</button>
          </li>
        </ul>
      ) : null}
      {!src && choosing && !paper ? (
        <ul className="m-0 flex max-h-80 list-none flex-col gap-2 overflow-auto p-0" aria-label={t('notes.pickPaper')}>
          {papers?.length === 0 ? <li className="text-step-0 text-ink">{t('notes.noPapers')}</li> : null}
          {papers?.map((p) => (
            <li key={p.id}><button type="button" className={ITEM} onClick={() => openPaper(p)}>{p.title}</button></li>
          ))}
        </ul>
      ) : null}
      {!src && paper ? (
        <div className="flex flex-col gap-2">
          {pages?.length === 0 ? <p className="m-0 text-step-0 text-ink">{t('crop.noPhotoPages')}</p> : null}
          <ul className="m-0 flex list-none flex-col gap-2 p-0" aria-label={t('crop.pages')}>
            {pages?.map((p) => (
              <li key={p.fileId}><button type="button" className={ITEM} onClick={() => openPage(p)}>{p.name}</button></li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
