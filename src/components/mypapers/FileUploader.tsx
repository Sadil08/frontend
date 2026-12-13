'use client';

import { DragEvent, useEffect, useId, useRef, useState } from 'react';
import { createLimiter } from '@/utils/queue';
import { uploadService, UploadProgress } from '@/services/uploadService';
import { MAX_FILES_PER_PAPER, UploadKind, UploadedFile } from '@/types/marking';
import { ui } from './ui';

interface Item {
  key: number;
  file: File;
  status: 'queued' | 'uploading' | 'done' | 'error';
  percent: number;
  uploaded?: UploadedFile;
  error?: string;
}

export interface FileUploaderProps {
  kind: UploadKind;
  label: string;
  hint?: string;
  required?: boolean;
  /** Called with the ready file ids (in the order added) whenever the list changes. */
  onChange: (state: { fileIds: string[]; uploading: boolean }) => void;
  /** injectable for tests */
  upload?: (file: File, kind: UploadKind, o: { onProgress: (p: UploadProgress) => void; signal?: AbortSignal }) => Promise<UploadedFile>;
}

let nextKey = 1;
/** Only this many files are decoded and sent at once: 40 parallel 12 MP photos crash iOS Safari and trip the 30/min limit. */
export const MAX_PARALLEL_UPLOADS = 3;

/** Drag-and-drop (or tap to choose) uploader with per-file progress, retry and remove. */
export default function FileUploader({ kind, label, hint, required, onChange, upload }: FileUploaderProps) {
  const inputId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [dragging, setDragging] = useState(false);
  const itemsRef = useRef<Item[]>([]);
  const limiter = useRef(createLimiter(MAX_PARALLEL_UPLOADS));
  const aborts = useRef(new Map<number, AbortController>());
  useEffect(() => {
    const map = aborts.current;
    return () => map.forEach((a) => a.abort());
  }, []);
  const doUpload = upload ?? ((f, k, o) => uploadService.upload(f, k, o));

  const commit = (next: Item[]) => {
    itemsRef.current = next;
    setItems(next);
    onChange({
      fileIds: next.filter((i) => i.status === 'done' && i.uploaded).map((i) => i.uploaded!.fileId),
      uploading: next.some((i) => i.status === 'uploading' || i.status === 'queued'),
    });
  };
  const patch = (key: number, p: Partial<Item>) =>
    commit(itemsRef.current.map((i) => (i.key === key ? { ...i, ...p } : i)));

  const run = (key: number, file: File) => {
    const ac = new AbortController();
    aborts.current.set(key, ac);
    return limiter.current(async () => {
      if (ac.signal.aborted || !itemsRef.current.some((i) => i.key === key)) return; // removed while waiting
      patch(key, { status: 'uploading', percent: 0 });
      try {
        const uploaded = await doUpload(file, kind, {
          onProgress: (p) => patch(key, { percent: p.percent }),
          signal: ac.signal,
        });
        patch(key, { status: 'done', percent: 100, uploaded, error: undefined });
      } catch (e) {
        if ((e as Error)?.name === 'AbortError') return; // removed by the student
        patch(key, { status: 'error', error: (e as Error).message || 'Upload failed.' });
      } finally {
        aborts.current.delete(key);
      }
    });
  };

  const add = (list: FileList | File[]) => {
    const files = Array.from(list);
    const room = MAX_FILES_PER_PAPER - itemsRef.current.length;
    const take = files.slice(0, Math.max(room, 0));
    const fresh: Item[] = take.map((file) => ({ key: nextKey++, file, status: 'queued', percent: 0 }));
    commit([...itemsRef.current, ...fresh]);
    fresh.forEach((i) => void run(i.key, i.file));
    if (files.length > take.length) {
      // surface the cap as an error item rather than silently dropping files
      commit([
        ...itemsRef.current,
        {
          key: nextKey++,
          file: new File([], `${files.length - take.length} more file(s)`),
          status: 'error',
          percent: 0,
          error: `You can add at most ${MAX_FILES_PER_PAPER} files.`,
        },
      ]);
    }
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer?.files?.length) add(e.dataTransfer.files);
  };

  const retry = (i: Item) => {
    patch(i.key, { status: 'queued', percent: 0, error: undefined });
    void run(i.key, i.file);
  };

  return (
    <div>
      <label htmlFor={inputId} className={ui.label}>
        {label}
        {required && <span aria-hidden="true"> *</span>}
      </label>
      <div
        data-testid="dropzone"
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={`rounded-t-lg border-2 border-dashed p-t-lg text-center ${
          dragging ? 'border-accent bg-accent-soft' : 'border-line-strong bg-surface-sunken'
        }`}
      >
        <p className="text-step-0 text-ink">Drag files here, or</p>
        <button type="button" className={`${ui.btnSecondary} mt-t-xs`} onClick={() => input.current?.click()}>
          Choose files
        </button>
        <input
          id={inputId}
          ref={input}
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp,application/pdf"
          className="sr-only"
          onChange={(e) => {
            if (e.target.files?.length) add(e.target.files);
            e.target.value = '';
          }}
        />
        <p className={`${ui.muted} mt-t-xs`}>{hint ?? 'JPG, PNG, WebP or PDF. Up to 15 MB each.'}</p>
      </div>

      {items.length > 0 && (
        <ul className="mt-t-sm space-y-t-xs" aria-label={`${label}: files`}>
          {items.map((i) => (
            <li key={i.key} className="rounded-t-md border border-line bg-surface-raised p-t-xs">
              <div className="flex items-center justify-between gap-t-xs">
                <span className="min-w-0 truncate text-step--1 text-ink">{i.file.name}</span>
                <span className="flex shrink-0 gap-t-xs">
                  {i.status === 'error' && i.file.size > 0 && (
                    <button type="button" className={ui.btnLink} onClick={() => retry(i)}>
                      Retry{' '}<span className="sr-only">{i.file.name}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    className={ui.btnLink}
                    onClick={() => {
                      aborts.current.get(i.key)?.abort();
                      commit(itemsRef.current.filter((x) => x.key !== i.key));
                    }}
                  >
                    Remove{' '}<span className="sr-only">{i.file.name}</span>
                  </button>
                </span>
              </div>
              {i.status === 'queued' && <p className="mt-t-2xs text-step--1 text-ink-soft">Waiting…</p>}
              {i.status === 'uploading' && (
                <div
                  role="progressbar"
                  aria-label={`Uploading ${i.file.name}`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={i.percent}
                  className="mt-t-2xs h-2 overflow-hidden rounded-t-pill bg-surface-sunken"
                >
                  <div className="h-full bg-accent transition-all motion-reduce:transition-none" style={{ width: `${i.percent}%` }} />
                </div>
              )}
              {i.status === 'done' && <p className="mt-t-2xs text-step--1 text-positive">Uploaded</p>}
              {i.status === 'error' && (
                <p className="mt-t-2xs text-step--1 text-negative" role="alert">
                  {i.error}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
