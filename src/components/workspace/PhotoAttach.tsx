'use client';

import { useRef, useState } from 'react';
import { uploadService } from '@/services/uploadService';
import { ui } from '@/components/mypapers/ui';

export interface PhotoItem {
  fileId: string;
  /** object URL or signed URL for the thumbnail; may be empty */
  url?: string;
}
interface Props {
  photos: PhotoItem[];
  onChange: (photos: PhotoItem[]) => void;
}

export default function PhotoAttach({ photos, onChange }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const current = useRef(photos);
  current.current = photos;

  async function onFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setError(null);
    for (const file of Array.from(files)) {
      setBusy((n) => n + 1);
      try {
        const done = await uploadService.upload(file, 'ANSWER_PAGE');
        const url = typeof URL !== 'undefined' && URL.createObjectURL ? URL.createObjectURL(file) : undefined;
        // update the ref synchronously: the next upload in this loop starts before React re-renders
        current.current = [...current.current, { fileId: done.fileId, url }];
        onChange(current.current);
      } catch (e) {
        setError((e as Error).message || 'That photo could not be uploaded.');
      } finally {
        setBusy((n) => n - 1);
      }
    }
    if (input.current) input.current.value = '';
  }

  return (
    <div>
      <label htmlFor="photo-input" className={`${ui.btnSecondary} cursor-pointer`}>
        Add photos of your working
      </label>
      <input
        id="photo-input"
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        className="sr-only"
        onChange={(e) => void onFiles(e.target.files)}
      />
      {busy > 0 && <p className={`${ui.muted} mt-t-xs`} role="status">Uploading {busy} {busy === 1 ? 'photo' : 'photos'}…</p>}
      {error && <p className={`${ui.alertError} mt-t-xs`} role="alert">{error}</p>}
      <ul className="mt-t-sm flex list-none flex-wrap gap-t-sm p-0" aria-label="Attached photos">
        {photos.map((p, i) => (
          <li key={p.fileId} className="relative">
            {p.url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={p.url} alt={`Photo ${i + 1} of your working`} className="h-28 w-28 rounded-t-md border border-line object-cover" />
            ) : (
              <div className="grid h-28 w-28 place-items-center rounded-t-md border border-line bg-surface-sunken text-step--1 text-ink-soft">Photo {i + 1}</div>
            )}
            <button
              type="button"
              className={`${ui.btnSecondary} mt-t-2xs w-full`}
              aria-label={`Remove photo ${i + 1}`}
              onClick={() => onChange(photos.filter((x) => x.fileId !== p.fileId))}
            >
              Remove
            </button>
          </li>
        ))}
      </ul>
      {photos.length === 0 && busy === 0 && <p className={`${ui.muted} mt-t-xs`}>No photos yet. You can add more than one page.</p>}
    </div>
  );
}
