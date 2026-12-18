'use client';

import { useRef } from 'react';
import { WsIcon } from './icons';
import type { PhotoItem } from '../PhotoAttach';

interface Props {
  photos: PhotoItem[];
  busy: number;
  error: string | null;
  onAdd: (files: File[]) => void;
  onRemove: (fileId: string) => void;
  urlFor?: (fileId: string) => string | undefined;
  onImageError?: (fileId: string) => void;
}

const btn =
  'v2-focus v2-state inline-flex min-h-[48px] items-center justify-center gap-2 rounded-t-md border px-4 text-step-0 font-semibold';

/** Photo mode: camera first (phones open the camera), gallery second. Presentational; mount with key={questionId}. */
export default function PhotoPanel({ photos, busy, error, onAdd, onRemove, urlFor, onImageError }: Props) {
  const camera = useRef<HTMLInputElement>(null);
  const gallery = useRef<HTMLInputElement>(null);
  const take = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length) onAdd(files);
  };
  return (
    <div className="flex flex-col gap-3" data-testid="photo-panel">
      <div className="flex flex-wrap gap-2">
        <button type="button" className={`${btn} border-transparent bg-accent text-accent-on hover:bg-accent-strong`} onClick={() => camera.current?.click()}>
          <WsIcon name="camera" /> Take a photo
        </button>
        <button type="button" className={`${btn} border-line-strong bg-surface-raised text-ink hover:bg-surface-sunken`} onClick={() => gallery.current?.click()}>
          Add photos of your working
        </button>
      </div>
      <input ref={camera} type="file" accept="image/jpeg,image/png,image/webp" capture="environment" className="v2-sr-only" tabIndex={-1} aria-label="Take a photo of your working" onChange={take} />
      <input ref={gallery} id="photo-input" type="file" accept="image/jpeg,image/png,image/webp" multiple className="v2-sr-only" tabIndex={-1} aria-label="Photos of your working" onChange={take} />
      {busy > 0 && (
        <p className="text-step--1 text-ink-soft" role="status">
          Uploading {busy} {busy === 1 ? 'photo' : 'photos'}…
        </p>
      )}
      {error && (
        <p className="rounded-t-md border border-pen bg-pen-soft p-3 text-step--1 text-pen" role="alert">
          {error}
        </p>
      )}
      <ul className="m-0 grid list-none grid-cols-2 gap-3 p-0 sm:grid-cols-3" aria-label="Attached photos">
        {photos.map((p, i) => {
          const src = p.url ?? urlFor?.(p.fileId);
          return (
            <li key={p.fileId} className="flex min-w-0 flex-col gap-1.5">
              {src ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={src} alt={`Photo ${i + 1} of your working`} onError={() => onImageError?.(p.fileId)} className="aspect-[4/3] w-full rounded-t-md border border-line object-cover" />
              ) : (
                <div className="grid aspect-[4/3] w-full place-items-center rounded-t-md border border-line bg-surface-sunken text-step--1 text-ink-soft">Photo {i + 1}</div>
              )}
              <button type="button" className={`${btn} border-line-strong bg-surface-raised text-ink hover:bg-surface-sunken`} aria-label={`Remove photo ${i + 1}`} onClick={() => onRemove(p.fileId)}>
                Remove
              </button>
            </li>
          );
        })}
      </ul>
      {photos.length === 0 && busy === 0 && <p className="text-step--1 text-ink-soft">No photos yet. You can add more than one page.</p>}
    </div>
  );
}
