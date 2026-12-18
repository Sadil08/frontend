import { useCallback, useEffect, useRef, useState } from 'react';
import { uploadService } from '@/services/uploadService';

/** Signed read URLs live 5 minutes on the server; refresh a little earlier. */
export const URL_MAX_AGE_MS = 4 * 60 * 1000;
/** Do not refresh the same file more often than this (an img onError loop must not hammer the API). */
export const URL_MIN_GAP_MS = 5 * 1000;

export const isStale = (fetchedAt: number | undefined, now: number, maxAgeMs = URL_MAX_AGE_MS) =>
  fetchedAt === undefined || now - fetchedAt >= maxAgeMs;

interface Entry {
  url: string;
  at: number;
}

export interface SignedUrls {
  urlFor: (fileId: string) => string | undefined;
  /** fetch a new URL for one file (used from img onError) */
  refresh: (fileId: string) => Promise<void>;
  /** refresh every listed file whose URL is older than the max age (used when the paper tab opens) */
  refreshIfStale: (fileIds: string[]) => Promise<void>;
}

/**
 * Keeps the signed file URLs from GET workspace together with when they were fetched, and renews them through
 * uploadService.getUrl when they are old or a file fails to load.
 */
export function useSignedUrls(initial: Record<string, string> | undefined, now: () => number = Date.now): SignedUrls {
  const [entries, setEntries] = useState<Record<string, Entry>>({});
  const ref = useRef<Record<string, Entry>>({});
  const inflight = useRef(new Map<string, Promise<void>>());

  useEffect(() => {
    const t = now();
    const next: Record<string, Entry> = {};
    for (const [id, url] of Object.entries(initial ?? {})) next[id] = { url, at: t };
    ref.current = next;
    setEntries(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initial]);

  const refresh = useCallback(
    (fileId: string) => {
      const running = inflight.current.get(fileId);
      if (running) return running;
      const prev = ref.current[fileId];
      if (prev && now() - prev.at < URL_MIN_GAP_MS) return Promise.resolve();
      const p = (async () => {
        try {
          const r = await uploadService.getUrl(fileId);
          ref.current = { ...ref.current, [fileId]: { url: r.url, at: now() } };
          setEntries(ref.current);
        } catch {
          /* keep the old URL; the caller shows its "not available" state */
        } finally {
          inflight.current.delete(fileId);
        }
      })();
      inflight.current.set(fileId, p);
      return p;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const refreshIfStale = useCallback(
    async (fileIds: string[]) => {
      const t = now();
      await Promise.all(fileIds.filter((id) => isStale(ref.current[id]?.at, t)).map((id) => refresh(id)));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [refresh]
  );

  const urlFor = useCallback((fileId: string) => entries[fileId]?.url, [entries]);
  return { urlFor, refresh, refreshIfStale };
}
