import { useCallback, useEffect, useRef, useState } from 'react';
import { myPaperService } from '@/services/myPaperService';
import { ConflictError, PaperLockedError, SessionExpiredError, ValidationError } from '@/services/apiErrors';
import { holdSession } from '@/utils/sessionHold';
import { Answer, AnswerMode } from '@/types/marking';

export interface AnswerDraft {
  mode: AnswerMode;
  text?: string;
  strokesJson?: string;
  fileIds?: string[];
}
/** Produces the draft at save time, so slow work (uploading the pad PNG) happens once per debounce, not per stroke. */
export type DraftProvider = (() => AnswerDraft | Promise<AnswerDraft>) & {
  /** cheap synchronous version of the draft (no uploads); used for the keepalive save when the page is going away */
  light?: () => AnswerDraft;
};
export type SaveStatus = 'idle' | 'dirty' | 'saving' | 'saved' | 'failed' | 'conflict';

export interface AutosaveOptions {
  paperId: string;
  debounceMs?: number;
  /** delays before automatic retries after a failure; the last one repeats until maxAutoRetries */
  retryDelaysMs?: number[];
  maxAutoRetries?: number;
  /** called after "Use theirs" so the page can reload the server copy (for that question only) */
  onUseTheirs?: (questionId: string) => void;
  onSaved?: (questionId: string, answer: Answer) => void;
  /** The server refused this answer. Return true if something stale was dropped, so one more try can work. */
  onRejected?: (questionId: string) => boolean;
}

export interface AnswerAutosave {
  status: SaveStatus;
  /** first question with an edit conflict (the banner shows one at a time), or null */
  conflictQuestionId: string | null;
  /** every question in conflict */
  conflictQuestionIds: string[];
  /** the paper is no longer READY: saves are refused for good */
  locked: boolean;
  /** a save got 401: the draft is kept, sign in again (another tab) and retry */
  sessionExpired: boolean;
  /** why the last failed save failed, in words for the student */
  errorMessage: string | null;
  /** queue (or replace) the pending save for a question; debounced (per call override via debounceMs) */
  schedule: (questionId: string, provider: DraftProvider, opts?: { debounceMs?: number }) => void;
  /** save everything pending now; resolves true when nothing is left unsaved */
  flush: () => Promise<boolean>;
  retry: () => Promise<boolean>;
  /** record the server version for a question (call when the workspace loads) */
  seedVersion: (questionId: string, version: number) => void;
  /** 409 resolution: keep my copy, take the server's current version number and save again */
  keepMine: () => Promise<void>;
  /** 409 resolution: drop my copy and let the page reload the server's */
  takeTheirs: () => void;
  hasPending: () => boolean;
}

/**
 * Debounced, ordered, never-lossy autosave of answers. Local drafts stay in `pending` until the
 * server accepts them. Saves run one at a time so version numbers never race.
 */
export function useAnswerAutosave(opts: AutosaveOptions): AnswerAutosave {
  const { paperId, debounceMs = 1500, retryDelaysMs = [2000, 4000, 8000, 16000], maxAutoRetries = 6 } = opts;
  const optsRef = useRef(opts);
  optsRef.current = opts;

  const pending = useRef(new Map<string, DraftProvider>());
  const versions = useRef(new Map<string, number>());
  const conflicts = useRef(new Set<string>());
  const lockedRef = useRef(false);
  const noRetry = useRef(false);
  const rejectedHeals = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const attempts = useRef(0);
  const chain = useRef<Promise<unknown>>(Promise.resolve());
  const mounted = useRef(true);
  const [status, setStatusState] = useState<SaveStatus>('idle');
  const [conflictIds, setConflictIds] = useState<string[]>([]);
  const [locked, setLocked] = useState(false);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const conflictQuestionId = conflictIds[0] ?? null;
  const syncConflicts = () => mounted.current && setConflictIds([...conflicts.current]);

  const setStatus = useCallback((s: SaveStatus) => mounted.current && setStatusState(s), []);

  const clearTimers = () => {
    if (timer.current) clearTimeout(timer.current);
    if (retryTimer.current) clearTimeout(retryTimer.current);
    timer.current = retryTimer.current = null;
  };

  const runAll = useCallback(async (): Promise<boolean> => {
    let failed = false;
    noRetry.current = false;
    if (lockedRef.current) return pending.current.size === 0;
    const queue = [...pending.current.keys()].filter((q) => !conflicts.current.has(q));
    if (queue.length) {
      setStatus('saving');
      if (mounted.current) {
        setSessionExpired(false);
        setErrorMessage(null);
      }
    }
    for (const qid of queue) {
      const provider = pending.current.get(qid);
      if (!provider) continue;
      try {
        const draft = await provider();
        if (pending.current.get(qid) !== provider) continue; // a newer edit replaced it; its own flush handles it
        const answer = await myPaperService.saveAnswer(paperId, qid, { ...draft, baseVersion: versions.current.get(qid) ?? 0 });
        versions.current.set(qid, answer.version);
        if (pending.current.get(qid) === provider) pending.current.delete(qid);
        rejectedHeals.current = 0;
        optsRef.current.onSaved?.(qid, answer);
      } catch (e) {
        if (e instanceof PaperLockedError) {
          lockedRef.current = true;
          if (mounted.current) setLocked(true);
          break;
        } else if (e instanceof ConflictError) {
          conflicts.current.add(qid);
          syncConflicts();
        } else {
          failed = true;
          if (e instanceof SessionExpiredError) {
            noRetry.current = true;
            if (mounted.current) {
              setSessionExpired(true);
              setErrorMessage(e.message);
            }
          } else if (e instanceof ValidationError) {
            if (optsRef.current.onRejected?.(qid)) {
              // a picture of the pad the server had already replaced: drop it, the next try sends a fresh one
              rejectedHeals.current += 1;
              if (rejectedHeals.current > 3) {
                noRetry.current = true;
                if (mounted.current) setErrorMessage(`The server did not accept this answer: ${e.message}`);
              }
            } else {
              // retrying the same body cannot succeed; say so instead of looping
              noRetry.current = true;
              if (mounted.current) setErrorMessage(`The server did not accept this answer (${e.message}). It may be too large: try a shorter answer or use Photo mode.`);
            }
          }
        }
      }
    }
    const unsaved = [...pending.current.keys()];
    if (lockedRef.current) {
      setStatus('failed');
    } else if (conflicts.current.size) {
      setStatus('conflict');
    } else if (failed) {
      setStatus('failed');
      if (!noRetry.current && attempts.current < maxAutoRetries && mounted.current) {
        const d = retryDelaysMs[Math.min(attempts.current, retryDelaysMs.length - 1)];
        attempts.current += 1;
        retryTimer.current = setTimeout(() => void flushRef.current(), d);
      }
    } else if (unsaved.length) {
      setStatus('dirty'); // edited again while saving; the debounce timer will pick it up
    } else {
      attempts.current = 0;
      setStatus('saved');
    }
    return unsaved.length === 0;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paperId, setStatus, maxAutoRetries, retryDelaysMs.join(',')]);

  const flush = useCallback((): Promise<boolean> => {
    clearTimers();
    const p = chain.current.then(runAll, runAll) as Promise<boolean>;
    chain.current = p.catch(() => false);
    return p;
  }, [runAll]);
  const flushRef = useRef(flush);
  flushRef.current = flush;

  const schedule = useCallback(
    (questionId: string, provider: DraftProvider, o?: { debounceMs?: number }) => {
      pending.current.set(questionId, provider);
      if (lockedRef.current) return;
      if (conflicts.current.has(questionId)) return; // keep local work; the banner decides what happens
      if (timer.current) clearTimeout(timer.current);
      if (retryTimer.current) {
        clearTimeout(retryTimer.current);
        retryTimer.current = null;
      }
      setStatus('dirty');
      timer.current = setTimeout(() => void flushRef.current(), o?.debounceMs ?? debounceMs);
    },
    [debounceMs, setStatus]
  );

  const seedVersion = useCallback((questionId: string, version: number) => {
    versions.current.set(questionId, version);
  }, []);

  const keepMine = useCallback(async () => {
    const qid = conflictQuestionId;
    if (!qid) return;
    try {
      const ws = await myPaperService.getWorkspace(paperId);
      versions.current.set(qid, ws.answers.find((a) => a.questionId === qid)?.version ?? 0);
    } catch {
      setStatus('failed');
      return; // still in conflict; local copy is kept
    }
    conflicts.current.delete(qid);
    syncConflicts();
    await flush();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conflictQuestionId, paperId, flush, setStatus]);

  const takeTheirs = useCallback(() => {
    const qid = conflictQuestionId;
    if (!qid) return;
    pending.current.delete(qid);
    conflicts.current.delete(qid);
    syncConflicts();
    setStatus(conflicts.current.size ? 'conflict' : pending.current.size ? 'dirty' : 'idle');
    optsRef.current.onUseTheirs?.(qid);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conflictQuestionId, setStatus]);

  // Save when the tab is hidden or closed, and on unmount. On pagehide an async flush (PNG render, upload,
  // axios) is killed by the browser, so also send the light draft (text / strokesJson) with a keepalive fetch.
  useEffect(() => {
    mounted.current = true;
    const release = holdSession(); // a 401 must not hard-navigate away from unsaved ink
    const queue = pending.current;
    const onHide = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden' && pending.current.size) void flushRef.current();
    };
    const onPageHide = (e: Event) => {
      if (!pending.current.size || lockedRef.current || (e as PageTransitionEvent).persisted) return;
      for (const [qid, provider] of pending.current) {
        if (conflicts.current.has(qid) || !provider.light) continue;
        const sent = myPaperService.saveAnswerKeepalive?.(paperId, qid, { ...provider.light(), baseVersion: versions.current.get(qid) ?? 0 });
        if (!sent) void flushRef.current();
      }
    };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', onPageHide);
      if (queue.size) void flushRef.current();
      mounted.current = false;
      clearTimers();
      release();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return {
    status,
    conflictQuestionId,
    conflictQuestionIds: conflictIds,
    locked,
    sessionExpired,
    errorMessage,
    schedule,
    flush,
    retry: flush,
    seedVersion,
    keepMine,
    takeTheirs,
    hasPending: () => pending.current.size > 0,
  };
}
