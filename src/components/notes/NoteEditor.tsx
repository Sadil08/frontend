'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import PenCanvas from '@/components/workspace/PenCanvas';
import { deserialise, type Stroke } from '@/components/workspace/strokes';
import MathText from '@/components/workspace/MathText';
import { autoMath, splitMath } from '@/components/workspace/math';
import { noteChatOn } from '@/services/noteChatService';
import { useI18n, type MessageKey } from '@/i18n';
import ExplainQuestion from '@/components/video/ExplainQuestion';
import NoteVideo from '@/components/video/NoteVideo';
import { explanationsOn } from '@/services/explanationService';
import { noteService, type Note, type NoteBlock, type NoteResult } from '@/services/noteService';
import { PaperQuestion } from '@/types/marking';
import { questionNumber, splitIntro } from '@/utils/sharedIntro';
import { Button } from '@/ui/v2/Button';
import AddCrop from './AddCrop';
import NoteChat from './NoteChat';
import NoteImage from './NoteImage';
import QuestionPicker, { questionLabel } from './QuestionPicker';
import { useAutosave, type Draft, type SaveState } from './useAutosave';

const STATE_KEY: Record<Exclude<SaveState, 'failed' | 'conflict'>, MessageKey> = { saved: 'notes.saved', saving: 'notes.saving', unsaved: 'notes.unsaved' };
const BACK = 'v2-focus inline-flex min-h-[44px] items-center rounded-t-md font-semibold text-accent underline underline-offset-2';

function navTitle(b: NoteBlock, i: number, t: (k: MessageKey, v?: Record<string, string | number>) => string): string {
  if (b.type === 'QUESTION') return b.gone ? t('notes.navGone') : b.label || t('notes.navQuestion');
  return t(b.type === 'INK' ? 'notes.navInk' : b.type === 'IMAGE' ? 'notes.navImage' : 'notes.navText', { n: i + 1 });
}
function navKind(b: NoteBlock, t: (k: MessageKey, v?: Record<string, string | number>) => string): string {
  return t(b.type === 'QUESTION' ? 'notes.navQuestion' : b.type === 'INK' ? 'notes.navInkKind' : b.type === 'IMAGE' ? 'notes.navImageKind' : 'notes.navTextKind');
}

const newId = () => (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `b${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`);

/** Text with a maths run in it, which reads better typeset than as the typed source. */
export function hasMaths(text: string): boolean {
  return splitMath(autoMath(text)).some((p) => p.type === 'math');
}

/**
 * A typed part. Text with maths in it is shown typeset, because the typed source ($\\frac{s}{\\sqrt{n}}$) is not
 * something a student should have to read; "Edit text" opens the box. Plain or empty text is the box straight away.
 */
export function TextPart({ text, label, placeholder, onText }: { text: string; label: string; placeholder: string; onText: (text: string) => void }) {
  const [editing, setEditing] = useState(() => !hasMaths(text));
  if (!editing) {
    return (
      <div className="flex flex-col gap-2">
        <div data-testid="text-preview" className="whitespace-pre-wrap break-words rounded-t-md border border-line bg-surface-sunken p-3 text-step-0 text-ink">
          <MathText text={text} />
        </div>
        <Button variant="secondary" onClick={() => setEditing(true)} className="self-start">Edit text</Button>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      <textarea aria-label={label} placeholder={placeholder} value={text} maxLength={10000} rows={Math.min(14, Math.max(3, text.split('\n').length + 1))} onChange={(e) => onText(e.target.value)} className="v2-focus w-full resize-y rounded-t-md border border-line bg-surface-raised p-3 text-step-0 text-ink" />
      {hasMaths(text) ? (
        <Button variant="secondary" onClick={() => setEditing(false)} className="self-start">Done, show it typeset</Button>
      ) : null}
    </div>
  );
}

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
  const [cropping, setCropping] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteFailed, setDeleteFailed] = useState(false);
  const { state, reason, change } = useAutosave(note);
  const [active, setActive] = useState<string | null>(note.blocks[0]?.id ?? null);
  const [results, setResults] = useState<Record<string, NoteResult>>({});
  useEffect(() => {
    let gone = false;
    noteService.results(note.id).then((r) => { if (!gone) setResults(r ?? {}); }, () => undefined);
    return () => { gone = true; };
  }, [note.id]);
  const current = draft.blocks.some((b) => b.id === active) ? active : draft.blocks[0]?.id ?? null;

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
    const id = newId();
    setBlocks((bs) => [...bs, { id, type: 'QUESTION', paperId, questionId: Number(q.id), label: questionLabel(q), text: q.text }]);
    setActive(id);
    setPicking(false);
  };

  const addImage = (fileId: string) => {
    const id = newId();
    setBlocks((bs) => [...bs, { id, type: 'IMAGE', fileId, caption: '' }]);
    setActive(id);
    setCropping(false);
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
      <div className="flex flex-col gap-3 md:grid md:grid-cols-[11rem_minmax(0,1fr)] md:items-start">
      {draft.blocks.length > 0 ? (
        <nav aria-label={t('notes.inThis')} className="flex min-w-0 flex-col gap-1">
          <p className="m-0 hidden text-step--1 text-ink-soft md:block">{t('notes.inThis')}</p>
          <ul className="m-0 flex list-none gap-1 overflow-x-auto p-0 md:flex-col md:overflow-visible">
            {draft.blocks.map((b, i) => {
              const r = results[b.id];
              return (
                <li key={b.id} className="flex-none md:flex-auto">
                  <button type="button" aria-current={b.id === current ? 'true' : undefined} onClick={() => setActive(b.id)} className={`v2-focus flex min-h-[44px] w-full items-center justify-between gap-2 rounded-t-md border px-3 py-1 text-left ${b.id === current ? 'border-accent bg-surface-raised' : 'border-line'}`}>
                    <span className="min-w-0">
                      <span className="block text-step-0 font-semibold text-ink">{navTitle(b, i, t)}</span>
                      <span className="hidden text-step--1 text-ink-soft md:block">{navKind(b, t)}</span>
                    </span>
                    {r ? <span className={`rounded-full px-2 text-step--1 font-bold ${r.awarded >= r.max ? 'bg-positive-soft text-positive' : 'bg-caution-soft text-caution'}`}>{r.awarded}/{r.max}</span> : null}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>
      ) : null}
      <ol className="m-0 flex min-w-0 list-none flex-col gap-3 p-0">
        {draft.blocks.map((b, i) => (
          <li key={b.id} hidden={b.id !== current} className={`flex-col gap-2 rounded-t-lg border border-line bg-paper p-3 ${b.id === current ? 'flex' : 'hidden'}`}>
            {chat ? <p className="m-0 text-step--1 text-ink-soft">{t('chat.part', { n: i + 1 })}</p> : null}
            {/* A long part scrolls inside its own box, so the tools around it stay where they are. */}
            <div data-testid="note-part-body" tabIndex={0} className="v2-focus max-h-[70dvh] min-w-0 overflow-y-auto">
            {b.type === 'TEXT' ? (
              <TextPart text={b.text} label={t('notes.textLabel')} placeholder={t('notes.textPlaceholder')} onText={(text) => patch(b.id, { ...b, text })} />
            ) : b.type === 'INK' ? (
              <div role="group" aria-label={t('notes.inkLabel')}>
                <PenCanvas initialStrokesJson={b.strokesJson} onChange={(c) => { if (!sameInk(b.strokesJson, c.strokes)) patch(b.id, { id: b.id, type: 'INK', strokesJson: c.strokesJson }); }} height={300} />
              </div>
            ) : b.type === 'IMAGE' ? (
              <NoteImage fileId={b.fileId} caption={b.caption} onCaption={(caption) => patch(b.id, { ...b, caption })} />
            ) : b.gone ? (
              <p className="m-0 text-step-0 text-ink-soft">{t('notes.questionGone')}</p>
            ) : (
              <div className="min-w-0">
                <p className="m-0 text-step--1 font-semibold text-ink-soft">{t('notes.questionLabel', { label: b.label ?? '' })}</p>
                {(() => {
                  const earlier = draft.blocks.slice(0, i).reverse().find((x) => x.type === 'QUESTION' && !x.gone && x.paperId === b.paperId && !!questionNumber(x.label) && questionNumber(x.label) === questionNumber(b.label) && x.id !== b.id);
                  const shared = earlier && earlier.type === 'QUESTION' ? splitIntro(b.text ?? '', earlier.text ?? '') : null;
                  return shared && earlier && earlier.type === 'QUESTION' ? (
                    <div className="mt-1 break-words text-step-0 text-ink">
                      <details className="mb-2 rounded-t-md border border-line bg-surface-raised p-2">
                        <summary className="v2-focus cursor-pointer text-step--1 font-semibold text-ink-soft">{t('notes.sharedIntro', { label: earlier.label ?? '' })}</summary>
                        <div className="mt-1"><MathText text={shared.intro} /></div>
                      </details>
                      <MathText text={shared.rest} />
                    </div>
                  ) : (
                    <div className="mt-1 break-words text-step-0 text-ink">
                      <MathText text={b.text ?? ''} />
                    </div>
                  );
                })()}
                {results[b.id] ? (
                  <section className="mt-3 flex flex-col gap-1 rounded-t-md border border-line bg-surface-raised p-3" aria-label={t('notes.marked')}>
                    <p className="m-0 text-step-0 font-semibold text-ink">{t('notes.marked')}: {t('notes.marksOf', { a: results[b.id].awarded, m: results[b.id].max })}</p>
                    {results[b.id].answer ? (
                      <div className="rounded-t-md border border-line bg-paper p-2">
                        <p className="m-0 text-step--1 font-semibold text-ink-soft">{t('notes.myWorking')}</p>
                        <div className="break-words text-step-0 text-ink"><MathText text={results[b.id].answer} /></div>
                      </div>
                    ) : null}
                    {results[b.id].reasons.length ? (
                      <ul className="m-0 list-disc pl-5 text-step-0 text-ink">
                        {results[b.id].reasons.map((x, k) => <li key={k}>{x}</li>)}
                      </ul>
                    ) : null}
                    {results[b.id].feedback ? <p className="m-0 text-step-0 text-ink-soft">{results[b.id].feedback}</p> : null}
                    {explanationsOn() && results[b.id].awarded < results[b.id].max ? (
                      <ExplainQuestion paperId={b.paperId} questionId={b.questionId} notes="" jobId={results[b.id].jobId} />
                    ) : null}
                  </section>
                ) : null}
                {explanationsOn() ? (
                  <div className="mt-3">
                    <ExplainQuestion paperId={b.paperId} questionId={b.questionId} notes={draft.blocks.map((x) => (x.type === 'TEXT' ? x.text : '')).filter(Boolean).join('\n')} />
                  </div>
                ) : null}
              </div>
            )}
            </div>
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
      </div>

      <div className="flex flex-wrap gap-2">
        <Button onClick={() => { const id = newId(); setBlocks((bs) => [...bs, { id, type: 'TEXT', text: '' }]); setActive(id); }}>{t('notes.addText')}</Button>
        <Button onClick={() => { const id = newId(); setBlocks((bs) => [...bs, { id, type: 'INK', strokesJson: '' }]); setActive(id); }}>{t('notes.addInk')}</Button>
        <Button onClick={() => setPicking(true)}>{t('notes.addQuestion')}</Button>
        <Button onClick={() => setCropping(true)}>{t('crop.add')}</Button>
      </div>
      {cropping ? <AddCrop onAdd={addImage} onClose={() => setCropping(false)} /> : null}
      {picking ? <QuestionPicker onPick={addQuestion} onClose={() => setPicking(false)} /> : null}
      {explanationsOn() ? (
        <NoteVideo noteId={note.id} saved={state === 'saved'} hasText={draft.blocks.some((b) => (b.type === 'TEXT' && !!b.text?.trim()) || (b.type === 'QUESTION' && !b.gone) || b.type === 'IMAGE' || (b.type === 'INK' && b.strokesJson.includes('"pts"')))} />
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
    {chat ? <NoteChat noteId={note.id} blocks={draft.blocks} saved={state === 'saved'} results={results} /> : null}
    </div>
  );
}
