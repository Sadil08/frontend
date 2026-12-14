'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ConflictError } from '@/services/apiErrors';
import { noteService, type Note, type NoteBlock } from '@/services/noteService';

export type SaveState = 'saved' | 'unsaved' | 'saving' | 'failed' | 'conflict';
export const SAVE_DELAY_MS = 900;

export interface Draft {
  title: string;
  blocks: NoteBlock[];
}

/**
 * Saves a note a moment after the last change. One save at a time, always against the version the server last gave;
 * a change made while saving is saved next. After a conflict nothing more is sent until the student reloads.
 */
export function useAutosave(note: Note) {
  const [state, setState] = useState<SaveState>('saved');
  const [reason, setReason] = useState('');
  const version = useRef(note.version);
  const pending = useRef<Draft | null>(null);
  const busy = useRef(false);
  const stopped = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const flush = useCallback(async () => {
    clearTimeout(timer.current);
    if (busy.current || stopped.current || !pending.current) return;
    const draft = pending.current;
    pending.current = null;
    busy.current = true;
    setState('saving');
    try {
      const saved = await noteService.save(note.id, { ...draft, version: version.current });
      version.current = saved.version;
      setState(pending.current ? 'unsaved' : 'saved');
    } catch (e) {
      pending.current ??= draft; // keep the work
      if (e instanceof ConflictError) {
        stopped.current = true;
        setState('conflict');
      } else {
        setReason(e instanceof Error ? e.message : '');
        setState('failed');
      }
      busy.current = false;
      return;
    }
    busy.current = false;
    if (pending.current) void flush();
  }, [note.id]);

  const change = useCallback(
    (draft: Draft) => {
      pending.current = draft;
      if (stopped.current) return;
      setState((s) => (s === 'saving' ? s : 'unsaved'));
      clearTimeout(timer.current);
      timer.current = setTimeout(() => void flush(), SAVE_DELAY_MS);
    },
    [flush],
  );

  // Leaving the screen saves at once; closing the tab with unsaved work asks first.
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (pending.current || busy.current) e.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => {
      window.removeEventListener('beforeunload', warn);
      void flush();
    };
  }, [flush]);

  return { state, reason, change, flush };
}
