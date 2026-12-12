import { useCallback, useEffect, useRef, useState } from 'react';
import { myPaperService } from '@/services/myPaperService';
import { ConflictError } from '@/services/apiErrors';
import { Answer, AnswerMode } from '@/types/marking';

export interface AnswerDraft {
  mode: AnswerMode;
  text?: string;
  strokesJson?: string;
  fileIds?: string[];
}
/** Produces the draft at save time, so slow work (uploading the pad PNG) happens once per debounce, not per stroke. */
export type DraftProvider = () => AnswerDraft | Promise<AnswerDraft>;
export type SaveStatus = 'idle' | 'dirty' | 'saving' | 'saved' | 'failed' | 'conflict';

export interface AutosaveOptions {
  paperId: string;
  debounceMs?: number;
  /** delays before automatic retries after a failure; the last one repeats until maxAutoRetries */
  retryDelaysMs?: number[];
  maxAutoRetries?: number;
  /** called after "Use theirs" so the page can reload the server copy */
  onUseTheirs?: (questionId: string) => void;
  onSaved?: (questionId: string, answer: Answer) => void;
}

export interface AnswerAutosave {
  status: SaveStatus;
  conflictQuestionId: string | null;
  /** queue (or replace) the pending save for a question; debounced */
  schedule: (questionId: string, provider: DraftProvider) => void;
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
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const attempts = useRef(0);
  const chain = useRef<Promise<unknown>>(Promise.resolve());
  const mounted = useRef(true);
  const [status, setStatusState] = useState<SaveStatus>('idle');
  const [conflictQuestionId, setConflictQuestionId] = useState<string | null>(null);

  const setStatus = useCallback((s: SaveStatus) => mounted.current && setStatusState(s), []);

  const clearTimers = () => {
    if (timer.current) clearTimeout(timer.current);
    if (retryTimer.current) clearTimeout(retryTimer.current);
    timer.current = retryTimer.current = null;
  };

  const runAll = useCallback(async (): Promise<boolean> => {
    let failed = false;
    const queue = [...pending.current.keys()].filter((q) => !conflicts.current.has(q));
    if (queue.length) setStatus('saving');
    for (const qid of queue) {
      const provider = pending.current.get(qid);
      if (!provider) continue;
      try {
        const draft = await provider();
        if (pending.current.get(qid) !== provider) continue; // a newer edit replaced it; its own flush handles it
        const answer = await myPaperService.saveAnswer(paperId, qid, { ...draft, baseVersion: versions.current.get(qid) ?? 0 });
        versions.current.set(qid, answer.version);
        if (pending.current.get(qid) === provider) pending.current.delete(qid);
        optsRef.current.onSaved?.(qid, answer);
      } catch (e) {
        if (e instanceof ConflictError) {
          conflicts.current.add(qid);
          if (mounted.current) setConflictQuestionId(qid);
        } else {
          failed = true;
        }
      }
    }
    const unsaved = [...pending.current.keys()];
    if (conflicts.current.size) {
      setStatus('conflict');
    } else if (failed) {
      setStatus('failed');
      if (attempts.current < maxAutoRetries && mounted.current) {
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
    (questionId: string, provider: DraftProvider) => {
      pending.current.set(questionId, provider);
      if (conflicts.current.has(questionId)) return; // keep local work; the banner decides what happens
      if (timer.current) clearTimeout(timer.current);
      if (retryTimer.current) {
        clearTimeout(retryTimer.current);
        retryTimer.current = null;
      }
      setStatus('dirty');
      timer.current = setTimeout(() => void flushRef.current(), debounceMs);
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
    setConflictQuestionId(null);
    await flush();
  }, [conflictQuestionId, paperId, flush, setStatus]);

  const takeTheirs = useCallback(() => {
    const qid = conflictQuestionId;
    if (!qid) return;
    pending.current.delete(qid);
    conflicts.current.delete(qid);
    setConflictQuestionId(null);
    setStatus(pending.current.size ? 'dirty' : 'idle');
    optsRef.current.onUseTheirs?.(qid);
  }, [conflictQuestionId, setStatus]);

  // Save when the tab is hidden or closed, and on unmount.
  useEffect(() => {
    mounted.current = true;
    const queue = pending.current;
    const onHide = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden' && pending.current.size) void flushRef.current();
    };
    const onPageHide = () => {
      if (pending.current.size) void flushRef.current();
    };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', onPageHide);
      if (queue.size) void flushRef.current();
      mounted.current = false;
      clearTimers();
    };
  }, []);

  return {
    status,
    conflictQuestionId,
    schedule,
    flush,
    retry: flush,
    seedVersion,
    keepMine,
    takeTheirs,
    hasPending: () => pending.current.size > 0,
  };
}
