'use client';

import { useEffect, useState } from 'react';
import { noteService, type NoteBlock, type NoteSummary } from '@/services/noteService';
import { Button } from '@/ui/v2/Button';

const storeKey = (noteId: string) => `edify.notepad.gotit.${noteId}`;

/** Pages the student has marked "got it", kept on this device only. */
export function readGotIt(noteId: string): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(storeKey(noteId)) ?? '[]');
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function writeGotIt(noteId: string, ids: string[]) {
  try {
    localStorage.setItem(storeKey(noteId), JSON.stringify(ids));
  } catch {
    /* private mode: the flag just is not kept */
  }
}

/** Put a page's blocks at the end of another notepad (or a new one). Returns the target's id. */
export async function copyPageTo(target: string | 'new', blocks: NoteBlock[]): Promise<string> {
  if (target === 'new') return (await noteService.create('', blocks)).id;
  const n = await noteService.get(target);
  await noteService.save(n.id, { title: n.title, blocks: [...n.blocks, ...blocks], version: n.version });
  return n.id;
}

/** Move a page to another notepad. Waits for the open notepad to be saved, so nothing is lost on the way. */
export function MovePage({ noteId, blocks, saved, onMoved }: { noteId: string; blocks: NoteBlock[]; saved: boolean; onMoved: () => void }) {
  const [open, setOpen] = useState(false);
  const [pads, setPads] = useState<NoteSummary[] | null>(null);
  const [target, setTarget] = useState('new');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!open) return;
    let live = true;
    noteService.list().then((l) => live && setPads(l.filter((n) => n.id !== noteId)), () => live && setFailed(true));
    return () => { live = false; };
  }, [open, noteId]);

  if (!open) return <Button variant="secondary" onClick={() => setOpen(true)}>Move to another notepad</Button>;

  const go = async () => {
    setBusy(true);
    setFailed(false);
    try {
      await copyPageTo(target, blocks);
      onMoved();
    } catch {
      setFailed(true);
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <label className="flex items-center gap-2 text-step-0 text-ink">
        Move this page to
        <select value={target} onChange={(e) => setTarget(e.target.value)} className="v2-focus min-h-[44px] rounded-t-md border border-line-strong bg-surface-raised px-2 text-step-0 text-ink">
          <option value="new">A new notepad</option>
          {pads?.map((p) => <option key={p.id} value={p.id}>{p.title || 'Untitled'}</option>)}
        </select>
      </label>
      <Button onClick={go} disabled={busy || !saved || !pads}>{busy ? 'Moving…' : 'Move'}</Button>
      <Button variant="quiet" onClick={() => setOpen(false)}>Cancel</Button>
      {failed ? <p role="alert" className="m-0 text-step-0 text-negative">The page was not moved. Nothing was lost; please try again.</p> : null}
    </div>
  );
}
