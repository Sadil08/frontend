'use client';

import { useRef } from 'react';
import { ui } from '@/components/mypapers/ui';

export interface PhotoItem {
  fileId: string;
  /** object URL of a photo picked in this session; saved photos use a signed URL (urlFor) instead */
  url?: string;
}
interface Props {
  photos: PhotoItem[];
  /** uploads in flight for THIS question (owned by the workspace, so switching question cannot mix them up) */
  busy: number;
  error: string | null;
  onAdd: (files: File[]) => void;
  onRemove: (fileId: string) => void;
  /** signed URL for a saved photo */
  urlFor?: (fileId: string) => string | undefined;
  /** a thumbnail failed to load (expired link): ask for a fresh URL */
  onImageError?: (fileId: string) => void;
}

/** Presentational: the workspace runs the uploads and keeps the photo list per question. Mount with key={questionId}. */
export default function PhotoAttach({ photos, busy, error, onAdd, onRemove, urlFor, onImageError }: Props) {
  const input = useRef<HTMLInputElement>(null);

  return (
    <div>
      <button type="button" className={ui.btnSecondary} onClick={() => input.current?.click()}>
        Add photos of your working
      </button>
      <input
        id="photo-input"
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        className="sr-only"
        tabIndex={-1}
        aria-label="Photos of your working"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = '';
          if (files.length) onAdd(files);
        }}
      />
      {busy > 0 && <p className={`${ui.muted} mt-t-xs`} role="status">Uploading {busy} {busy === 1 ? 'photo' : 'photos'}…</p>}
      {error && <p className={`${ui.alertError} mt-t-xs`} role="alert">{error}</p>}
      <ul className="mt-t-sm flex list-none flex-wrap gap-t-sm p-0" aria-label="Attached photos">
        {photos.map((p, i) => {
          const src = p.url ?? urlFor?.(p.fileId);
          return (
            <li key={p.fileId} className="relative">
              {src ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={src} alt={`Photo ${i + 1} of your working`} onError={() => onImageError?.(p.fileId)} className="h-28 w-28 rounded-t-md border border-line object-cover" />
              ) : (
                <div className="grid h-28 w-28 place-items-center rounded-t-md border border-line bg-surface-sunken text-step--1 text-ink-soft">Photo {i + 1}</div>
              )}
              <button type="button" className={`${ui.btnSecondary} mt-t-2xs w-full`} aria-label={`Remove photo ${i + 1}`} onClick={() => onRemove(p.fileId)}>
                Remove
              </button>
            </li>
          );
        })}
      </ul>
      {photos.length === 0 && busy === 0 && <p className={`${ui.muted} mt-t-xs`}>No photos yet. You can add more than one page.</p>}
    </div>
  );
}
