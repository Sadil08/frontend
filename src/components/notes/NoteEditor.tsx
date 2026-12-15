'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import PenCanvas from '@/components/workspace/PenCanvas';
import { deserialise, type Stroke } from '@/components/workspace/strokes';
import MathText from '@/components/workspace/MathText';
import { noteChatOn } from '@/services/noteChatService';
import { useI18n, type MessageKey } from '@/i18n';
import ExplainQuestion from '@/components/video/ExplainQuestion';
import NoteVideo from '@/components/video/NoteVideo';
import { explanationsOn } from '@/services/explanationService';
import { noteService, type Note, type NoteBlock } from '@/services/noteService';
import { PaperQuestion } from '@/types/marking';
import { Button } from '@/ui/v2/Button';
import NoteChat from './NoteChat';
import QuestionPicker, { questionLabel } from './QuestionPicker';
import { useAutosave, type Draft, type SaveState } from './useAutosave';

const STATE_KEY: Record<Exclude<SaveState, 'failed' | 'conflict'>, MessageKey> = { saved: 'notes.saved', saving: 'notes.saving', unsaved: 'notes.unsaved' };
const BACK = 'v2-focus inline-flex min-h-[44px] items-center rounded-t-md font-semibold text-accent underline underline-offset-2';

const newId = () => (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `b${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`);

/** The pad also reports when it only redraws; that is not an edit and must not be saved. */
export function sameInk(saved: string, strokes: Stroke[]): boolean {
  const before = deserialise(saved).strokes;
  return before.length === strokes.length && before.every((s, i) => s.id === strokes[i].id && s.points.length === strokes[i].points.length);
}

/** Loads a note, then hands it to the editor. Reloading (after a conflict) remounts the editor with the fresh copy. */
export default function NoteEditor({ id }: { id: string }) {
  const { t } = useI18n();
  const [note, setNote] = useState<Note | null>(null);
  const [failed, setFailed] = useState(false);
  const [round, setRound] = useState(0);

  // Only the newest request may answer: a late second copy would remount the editor with an old version.
  const latest = useRef(0);
  const load = useCallback(() => {
    const mine = ++latest.current;
    setNote(null);
    setFailed(false);
    noteService.get(id).then(
      (n) => {
        if (mine !== latest.current) return;
        setNote(n);
        setRound(mine);
      },
      () => mine === latest.current && setFailed(true),
    );
  }, [id]);
  useEffect(load, [load]);

  if (failed) {
    return (
      <div role="alert" className="flex flex-col items-start gap-3">
        <p className="m-0 text-step-0 text-negative">{t('notes.loadFailed')}</p>
        <Button variant="secondary" onClick={load}>{t('notes.retry')}</Button>
        <Link href="/notes" className={BACK}>{t('notes.back')}</Link>
      </div>
    );
  }
  return note ? <Editor key={round} note={note} onReload={load} /> : <p role="status" className="text-ink-soft">{t('notes.loading')}</p>;
}

function Editor({ note, onReload }: { note: Note; onReload: () => void }) {
  const { t } = useI18n();
  const router = useRouter();
  const [draft, setDraft] = useState<Draft>({ title: note.title === 'Untitled note' ? '' : note.title, blocks: note.blocks });
  const [picking, setPicking] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteFailed, setDeleteFailed] = useState(false);
  const { state, reason, change } = useAutosave(note);

  const update = (next: (d: Draft) => Draft) =>
    setDraft((d) => {
      const n = next(d);
      change(n);
      return n;
    });
  const setBlocks = (f: (b: NoteBlock[]) => NoteBlock[]) => update((d) => ({ ...d, blocks: f(d.blocks) }));
  const patch = (id: string, block: NoteBlock) => setBlocks((bs) => bs.map((b) => (b.id === id ? block : b)));
  const move = (i: number, by: number) =>
    setBlocks((bs) => {
      const n = [...bs];
      [n[i], n[i + by]] = [n[i + by], n[i]];
      return n;
    });

  const addQuestion = (paperId: number, q: PaperQuestion) => {
    setBlocks((bs) => [...bs, { id: newId(), type: 'QUESTION', paperId, questionId: Number(q.id), label: questionLabel(q), text: q.text }]);
    setPicking(false);
  };

  const destroy = async () => {
    try {
      await noteService.remove(note.id);
      router.replace('/notes');
    } catch {
      setDeleteFailed(true);
    }
  };

  const chat = noteChatOn();
  return (
    <div className={chat ? 'flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start' : 'flex flex-col gap-4'}>
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/notes" className={BACK}>{t('notes.back')}</Link>
        <p role="status" className="m-0 text-step--1 text-ink-soft">
          {state === 'failed' ? t('notes.saveFailed', { reason }) : state === 'conflict' ? t('notes.unsaved') : t(STATE_KEY[state])}
        </p>
      </div>
      {state === 'conflict' ? (
        <div role="alert" className="flex flex-col items-start gap-2 rounded-t-lg bg-caution-soft p-3">
          <p className="m-0 text-step-0 text-ink">{t('notes.conflict')}</p>
          <Button variant="secondary" onClick={onReload}>{t('notes.loadNewer')}</Button>
        </div>
      ) : null}
      <h1 className="v2-sr-only">{draft.title || t('notes.untitled')}</h1>
      <input aria-label={t('notes.titleLabel')} placeholder={t('notes.untitled')} maxLength={120} value={draft.title} onChange={(e) => update((d) => ({ ...d, title: e.target.value }))} className="v2-focus min-h-[52px] w-full rounded-t-md border border-line bg-surface-raised px-3 font-serif text-step-2 font-semibold text-ink" />

      {draft.blocks.length === 0 ? <p className="text-step-0 text-ink-soft">{t('notes.blank')}</p> : null}
      <ol className="m-0 flex list-none flex-col gap-3 p-0">
        {draft.blocks.map((b, i) => (
          <li key={b.id} className="flex flex-col gap-2 rounded-t-lg border border-line bg-paper p-3">
            {chat ? <p className="m-0 text-step--1 text-ink-soft">{t('chat.part', { n: i + 1 })}</p> : null}
            {b.type === 'TEXT' ? (
              <textarea aria-label={t('notes.textLabel')} placeholder={t('notes.textPlaceholder')} value={b.text} maxLength={10000} rows={Math.min(14, Math.max(3, b.text.split('\n').length + 1))} onChange={(e) => patch(b.id, { ...b, text: e.target.value })} className="v2-focus w-full resize-y rounded-t-md border border-line bg-surface-raised p-3 text-step-0 text-ink" />
            ) : b.type === 'INK' ? (
              <div role="group" aria-label={t('notes.inkLabel')}>
                <PenCanvas initialStrokesJson={b.strokesJson} onChange={(c) => { if (!sameInk(b.strokesJson, c.strokes)) patch(b.id, { id: b.id, type: 'INK', strokesJson: c.strokesJson }); }} height={300} />
              </div>
            ) : b.gone ? (
              <p className="m-0 text-step-0 text-ink-soft">{t('notes.questionGone')}</p>
            ) : (
              <div className="min-w-0">
                <p className="m-0 text-step--1 font-semibold text-ink-soft">{t('notes.questionLabel', { label: b.label ?? '' })}</p>
                <div className="mt-1 break-words text-step-0 text-ink">
                  <MathText text={b.text ?? ''} />
                </div>
                {explanationsOn() ? (
                  <div className="mt-3">
                    <ExplainQuestion paperId={b.paperId} questionId={b.questionId} notes={draft.blocks.map((x) => (x.type === 'TEXT' ? x.text : '')).filter(Boolean).join('\n')} />
                  </div>
                ) : null}
              </div>
            )}
            {removing === b.id ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-step-0 text-ink">{t('notes.confirmRemove')}</span>
                <Button variant="secondary" onClick={() => { setBlocks((bs) => bs.filter((x) => x.id !== b.id)); setRemoving(null); }}>{t('notes.yes')}</Button>
                <Button variant="secondary" onClick={() => setRemoving(null)}>{t('notes.no')}</Button>
              </div>
            ) : (
              <div className="flex flex-wrap justify-end gap-2">
                <Button variant="secondary" disabled={i === 0} onClick={() => move(i, -1)}>{t('notes.moveUp')}</Button>
                <Button variant="secondary" disabled={i === draft.blocks.length - 1} onClick={() => move(i, 1)}>{t('notes.moveDown')}</Button>
                <Button variant="secondary" onClick={() => setRemoving(b.id)}>{t('notes.remove')}</Button>
              </div>
            )}
          </li>
        ))}
      </ol>

      <div className="flex flex-wrap gap-2">
        <Button onClick={() => setBlocks((bs) => [...bs, { id: newId(), type: 'TEXT', text: '' }])}>{t('notes.addText')}</Button>
        <Button onClick={() => setBlocks((bs) => [...bs, { id: newId(), type: 'INK', strokesJson: '' }])}>{t('notes.addInk')}</Button>
        <Button onClick={() => setPicking(true)}>{t('notes.addQuestion')}</Button>
      </div>
      {picking ? <QuestionPicker onPick={addQuestion} onClose={() => setPicking(false)} /> : null}
      {explanationsOn() ? (
        <NoteVideo noteId={note.id} saved={state === 'saved'} hasText={draft.blocks.some((b) => (b.type === 'TEXT' && !!b.text?.trim()) || (b.type === 'QUESTION' && !b.gone))} />
      ) : null}

      <div className="mt-4 border-t border-line pt-3">
        {deleting ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-step-0 text-ink">{t('notes.confirmDelete')}</span>
            <Button variant="secondary" onClick={destroy}>{t('notes.delete')}</Button>
            <Button variant="secondary" onClick={() => setDeleting(false)}>{t('notes.no')}</Button>
          </div>
        ) : (
          <Button variant="secondary" onClick={() => setDeleting(true)}>{t('notes.delete')}</Button>
        )}
        {deleteFailed ? <p role="alert" className="mt-2 text-step-0 text-negative">{t('notes.loadFailed')}</p> : null}
      </div>
    </div>
    {chat ? <NoteChat noteId={note.id} blocks={draft.blocks} saved={state === 'saved'} /> : null}
    </div>
  );
}
