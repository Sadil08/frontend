'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { uploadService, validateFile, type UploadProgress } from '@/services/uploadService';
import { MAX_FILES_PER_PAPER, type UploadKind, type UploadedFile } from '@/types/marking';
import { createLimiter } from '@/utils/queue';

export interface QueueItem {
  key: number;
  file: File;
  status: 'queued' | 'uploading' | 'done' | 'error';
  percent: number;
  uploaded?: UploadedFile;
  error?: string;
  /** object URL for an image thumbnail (not for PDFs) */
  preview?: string;
  /** set once the image has been measured and looks too small to read comfortably */
  lowRes?: boolean;
}

export type UploadFn = (file: File, kind: UploadKind, o: { onProgress: (p: UploadProgress) => void; signal?: AbortSignal }) => Promise<UploadedFile>;

/** Only this many files are decoded and sent at once: 40 parallel 12 MP photos crash iOS Safari and trip the rate limit. */
export const MAX_PARALLEL = 3;

/** A photo whose shortest side is under 1000 px or that has under 1 megapixel is likely hard to read after compression. */
export function isLowRes(width: number, height: number): boolean {
  return Math.min(width, height) < 1000 || width * height < 1_000_000;
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

let nextKey = 1;

/** Upload queue for one kind of file: limited parallelism, determinate progress, retry, remove, thumbnails and a size check. */
export function useUploadQueue(kind: UploadKind, onChange: (s: { fileIds: string[]; uploading: boolean }) => void, upload?: UploadFn) {
  const [items, setItems] = useState<QueueItem[]>([]);
  const ref = useRef<QueueItem[]>([]);
  const limiter = useRef(createLimiter(MAX_PARALLEL));
  const aborts = useRef(new Map<number, AbortController>());
  const doUpload: UploadFn = upload ?? ((f, k, o) => uploadService.upload(f, k, o));
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const commit = useCallback((next: QueueItem[]) => {
    ref.current = next;
    setItems(next);
    onChangeRef.current({
      fileIds: next.filter((i) => i.status === 'done' && i.uploaded).map((i) => i.uploaded!.fileId),
      uploading: next.some((i) => i.status === 'uploading' || i.status === 'queued'),
    });
  }, []);
  const patch = useCallback((key: number, p: Partial<QueueItem>) => commit(ref.current.map((i) => (i.key === key ? { ...i, ...p } : i))), [commit]);

  useEffect(() => {
    const map = aborts.current;
    return () => {
      map.forEach((a) => a.abort());
      ref.current.forEach((i) => i.preview && URL.revokeObjectURL(i.preview));
    };
  }, []);

  const run = useCallback(
    (key: number, file: File) => {
      const ac = new AbortController();
      aborts.current.set(key, ac);
      return limiter.current(async () => {
        if (ac.signal.aborted || !ref.current.some((i) => i.key === key)) return;
        patch(key, { status: 'uploading', percent: 0 });
        try {
          const uploaded = await doUpload(file, kind, { onProgress: (p) => patch(key, { percent: p.percent }), signal: ac.signal });
          patch(key, { status: 'done', percent: 100, uploaded, error: undefined });
        } catch (e) {
          if ((e as Error)?.name === 'AbortError') return;
          patch(key, { status: 'error', error: (e as Error).message || 'Upload failed.' });
        } finally {
          aborts.current.delete(key);
        }
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [kind, patch],
  );

  const measure = useCallback(
    (key: number, url: string) => {
      const img = new Image();
      img.onload = () => patch(key, { lowRes: isLowRes(img.naturalWidth, img.naturalHeight) });
      img.src = url;
    },
    [patch],
  );

  const add = useCallback(
    (list: FileList | File[]) => {
      const files = Array.from(list);
      const room = Math.max(0, MAX_FILES_PER_PAPER - ref.current.length);
      const take = files.slice(0, room);
      const fresh: QueueItem[] = take.map((file) => {
        const problem = tryValidate(file);
        const preview = !problem && file.type.startsWith('image/') ? URL.createObjectURL(file) : undefined;
        return { key: nextKey++, file, status: problem ? 'error' : 'queued', percent: 0, error: problem ?? undefined, preview };
      });
      const extra: QueueItem[] =
        files.length > take.length
          ? [{ key: nextKey++, file: new File([], `${files.length - take.length} more file(s)`), status: 'error', percent: 0, error: `You can add at most ${MAX_FILES_PER_PAPER} files.` }]
          : [];
      commit([...ref.current, ...fresh, ...extra]);
      fresh.forEach((i) => {
        if (i.status === 'queued') void run(i.key, i.file);
        if (i.preview) measure(i.key, i.preview);
      });
    },
    [commit, run, measure],
  );

  const retry = useCallback(
    (key: number) => {
      const i = ref.current.find((x) => x.key === key);
      if (!i || i.file.size === 0) return;
      patch(key, { status: 'queued', percent: 0, error: undefined });
      void run(key, i.file);
    },
    [patch, run],
  );

  const remove = useCallback(
    (key: number) => {
      aborts.current.get(key)?.abort();
      const gone = ref.current.find((i) => i.key === key);
      if (gone?.preview) URL.revokeObjectURL(gone.preview);
      commit(ref.current.filter((i) => i.key !== key));
    },
    [commit],
  );

  return { items, add, retry, remove };
}

function tryValidate(file: File): string | null {
  try {
    validateFile(file);
    return null;
  } catch (e) {
    return (e as Error).message;
  }
}
