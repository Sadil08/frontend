'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { useI18n } from '@/i18n';
import { noteService, type NoteSummary } from '@/services/noteService';
import { Button } from '@/ui/v2/Button';
import StorageMeter from './StorageMeter';
import { mistakeService } from '@/services/mistakeService';
import { fillMistakesPad, MISTAKES_TITLE, mistakesByPaper, paperPadTitle } from './mistakesPad';
import type { Mistake } from '@/types/marking';
import { serverDate } from '@/utils/serverTime';

export interface NoteGroup {
  heading: string;
  notes: NoteSummary[];
}

/** Notepads about one paper sit together under its name; the Mistakes pad and everything else get their own groups. Newest first inside each. */
export function groupNotes(notes: NoteSummary[]): NoteGroup[] {
  const byPaper = new Map<string, NoteSummary[]>();
  const mistakes: NoteSummary[] = [];
  const other: NoteSummary[] = [];
  for (const n of notes) {
    if (n.title === MISTAKES_TITLE) mistakes.push(n);
    else if (n.paperName) byPaper.set(n.paperName, [...(byPaper.get(n.paperName) ?? []), n]);
    else other.push(n);
  }
  const newest = (g: NoteSummary[]) => Math.max(...g.map((n) => serverDate(n.updatedAt).getTime()));
  const groups: NoteGroup[] = [...byPaper.entries()].sort((a, b) => newest(b[1]) - newest(a[1])).map(([heading, list]) => ({ heading, notes: list }));
  if (mistakes.length) groups.push({ heading: 'My mistakes, from all papers', notes: mistakes });
  if (other.length) groups.push({ heading: groups.length ? 'Other notepads' : 'Notepads', notes: other });
  return groups;
}

export default function NotesList() {
  const { t, locale } = useI18n();
  const router = useRouter();
  const [q, setQ] = useState('');
  const [notes, setNotes] = useState<NoteSummary[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [creating, setCreating] = useState(false);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [newName, setNewName] = useState('');
  const [renameError, setRenameError] = useState('');

  const rename = async (id: string) => {
    setRenameError('');
    try {
      const full = await noteService.get(id);
      await noteService.save(id, { title: newName.trim().slice(0, 120), blocks: full.blocks, version: full.version });
      setRenaming(null);
      await load(q, () => false);
    } catch {
      setRenameError('We could not rename the notepad. Please try again.');
    }
  };

  const load = useCallback(async (term: string, stale: () => boolean) => {
    try {
      const list = await noteService.list(term.trim());
      if (!stale()) {
        setNotes(list);
        setFailed(false);
      }
    } catch {
      if (!stale()) setFailed(true);
    }
  }, []);

  useEffect(() => {
    let gone = false;
    const timer = setTimeout(() => void load(q, () => gone), q ? 300 : 0);
    return () => {
      gone = true;
      clearTimeout(timer);
    };
  }, [q, load]);

  const [mistakeList, setMistakeList] = useState<Mistake[]>([]);
  useEffect(() => {
    let gone = false;
    Promise.resolve(mistakeService.list()).then((l) => !gone && setMistakeList(l ?? []), () => undefined);
    return () => {
      gone = true;
    };
  }, []);
  const perPaper = mistakesByPaper(mistakeList);
  const [gathering, setGathering] = useState(false);
  const [gatherMsg, setGatherMsg] = useState('');
  const gatherPaper = async (g: { name: string; mistakes: Mistake[] }) => {
    setGathering(true);
    setGatherMsg('');
    try {
      const r = await fillMistakesPad(g.mistakes, paperPadTitle(g.name));
      router.push(`/notes/${r.id}`);
    } catch {
      setGatherMsg('We could not gather your mistakes. Please try again.');
      setGathering(false);
    }
  };
  const gather = async () => {
    setGathering(true);
    setGatherMsg('');
    try {
      const list = await mistakeService.list();
      if (list.length === 0) {
        setGatherMsg('You have not saved any mistakes yet.');
      } else {
        const r = await fillMistakesPad(list);
        router.push(`/notes/${r.id}`);
        return;
      }
    } catch {
      setGatherMsg('We could not gather your mistakes. Please try again.');
    }
    setGathering(false);
  };

  const create = async () => {
    setCreating(true);
    try {
      const n = await noteService.create('');
      router.push(`/notes/${n.id}`);
    } catch {
      setFailed(true);
      setCreating(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="m-0 font-serif text-step-3 font-bold text-ink">{t('notes.title')}</h1>
        <Button onClick={create} disabled={creating}>{t('notes.new')}</Button>
      </div>
      <Link href="/notebook" className="v2-focus inline-flex min-h-[44px] items-center self-start rounded-t-md font-semibold text-accent underline underline-offset-2">{t('notes.mistakes')}</Link>
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="secondary" onClick={gather} disabled={gathering}>Put my mistakes in a notepad</Button>
        {gatherMsg ? <p role="status" className="m-0 text-step-0 text-ink-soft">{gatherMsg}</p> : null}
      </div>
      {perPaper.length > 0 ? (
        <div className="flex flex-col gap-2" role="group" aria-label="Mistakes by paper">
          <p className="m-0 text-step-0 text-ink-soft">Or make one mistakes notepad for a single paper:</p>
          <div className="flex flex-wrap gap-2">
            {perPaper.map((g) => (
              <Button key={g.paperId} variant="secondary" disabled={gathering} onClick={() => gatherPaper(g)}>
                {g.name} ({g.mistakes.length})
              </Button>
            ))}
          </div>
        </div>
      ) : null}
      <StorageMeter />
      <input type="search" aria-label={t('notes.search')} placeholder={t('notes.search')} value={q} maxLength={100} onChange={(e) => setQ(e.target.value)} className="v2-focus min-h-[44px] w-full rounded-t-md border border-line-strong bg-surface-raised px-3 text-step-0 text-ink" />
      {failed ? (
        <div role="alert" className="flex flex-wrap items-center gap-3 text-step-0 text-negative">
          {t('notes.loadFailed')}
          <Button variant="secondary" onClick={() => void load(q, () => false)}>{t('notes.retry')}</Button>
        </div>
      ) : null}
      {!notes && !failed ? <p role="status" className="text-ink-soft">{t('notes.loading')}</p> : null}
      {notes && notes.length === 0 ? <p className="text-step-0 text-ink-soft">{q ? t('notes.noMatch') : t('notes.empty')}</p> : null}
      {renameError ? <p role="alert" className="m-0 text-step-0 text-negative">{renameError}</p> : null}
      {notes ? groupNotes(notes).map((g) => (
        <section key={g.heading} aria-label={g.heading} className="flex flex-col gap-3">
          <h2 className="m-0 border-b border-line pb-1 font-serif text-step-1 font-semibold text-ink">{g.heading} <span className="text-step--1 font-normal text-ink-soft">({g.notes.length})</span></h2>
          <ul className="m-0 grid list-none gap-3 p-0 sm:grid-cols-2">
            {g.notes.map((n) => (
              <li key={n.id} className="flex flex-col gap-2 rounded-t-lg border border-line bg-surface-raised p-4">
                {renaming === n.id ? (
                  <div className="flex flex-col gap-2">
                    <input aria-label="Notepad name" maxLength={120} value={newName} onChange={(e) => setNewName(e.target.value)} className="v2-focus min-h-[44px] w-full rounded-md border border-line bg-surface px-3 text-step-0 text-ink" />
                    <div className="flex gap-2">
                      <Button onClick={() => rename(n.id)}>Save name</Button>
                      <Button variant="secondary" onClick={() => setRenaming(null)}>Cancel</Button>
                    </div>
                  </div>
                ) : (
                  <>
                    <Link href={`/notes/${n.id}`} className="v2-focus v2-state flex min-h-[44px] flex-col gap-1 no-underline">
                      <span className="break-words font-serif text-step-1 font-semibold text-ink">{n.title}</span>
                      <span className="text-step--1 text-ink-soft">{n.pageCount ? `${n.pageCount} ${n.pageCount === 1 ? 'page' : 'pages'} · ` : ''}{t('notes.updated', { date: serverDate(n.updatedAt).toLocaleDateString(locale) })}</span>
                    </Link>
                    <div>
                      <Button variant="secondary" aria-label={`Rename ${n.title}`} onClick={() => { setNewName(n.title === 'Untitled note' ? '' : n.title); setRenaming(n.id); }}>Rename</Button>
                    </div>
                  </>
                )}
              </li>
            ))}
          </ul>
        </section>
      )) : null}
    </div>
  );
}
