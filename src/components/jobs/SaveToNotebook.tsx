'use client';

import Link from 'next/link';
import { useState } from 'react';
import { mistakeService } from '@/services/mistakeService';
import { MistakeTag } from '@/types/marking';
import { ui } from '@/components/mypapers/ui';

export const TAGS: { value: MistakeTag; label: string; hint: string }[] = [
  { value: 'CARELESS', label: 'Careless', hint: 'I knew it but slipped' },
  { value: 'CONCEPT', label: 'Concept', hint: 'I did not understand the idea' },
  { value: 'METHOD', label: 'Method', hint: 'Wrong or missing method' },
  { value: 'TIME', label: 'Time', hint: 'I ran out of time' },
];

/** "Save to notebook": tag + optional note. Posting again is safe (the API is idempotent), so saved is just a state. */
export default function SaveToNotebook({ jobId, questionId, label }: { jobId: string; questionId: string; label: string }) {
  const [open, setOpen] = useState(false);
  const [tag, setTag] = useState<MistakeTag | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    if (!tag) return;
    setBusy(true);
    setError(null);
    try {
      await mistakeService.create({ jobId, questionId, tag, ...(note.trim() ? { note: note.trim() } : {}) });
      setSaved(true);
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  }

  if (saved) {
    return (
      <p role="status" className="text-step--1 text-positive">
        {'✓'} Saved to your notebook. <Link href="/notebook" className={ui.btnLink}>Open notebook</Link>
      </p>
    );
  }
  if (!open) {
    return (
      <button type="button" className={ui.btnSecondary} onClick={() => setOpen(true)} aria-label={`Save question ${label} to notebook`}>
        Save to notebook
      </button>
    );
  }
  return (
    <fieldset className="rounded-t-md border border-line p-t-sm">
      <legend className={ui.label}>What kind of mistake was it?</legend>
      <div
        className="flex flex-wrap gap-t-xs"
        role="radiogroup"
        aria-label="Mistake type"
        onKeyDown={(e) => {
          // radio group keyboard model: arrows move the choice, only one tab stop
          const i = TAGS.findIndex((t) => t.value === tag);
          const dir = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
          if (!dir) return;
          e.preventDefault();
          const n = TAGS[(i + dir + TAGS.length) % TAGS.length];
          setTag(n.value);
          (e.currentTarget.querySelector(`[data-tag="${n.value}"]`) as HTMLElement | null)?.focus();
        }}
      >
        {TAGS.map((t, n) => (
          <button key={t.value} type="button" role="radio" data-tag={t.value} tabIndex={tag === t.value || (tag === null && n === 0) ? 0 : -1} aria-checked={tag === t.value} title={t.hint} className={tag === t.value ? ui.btnPrimary : ui.btnSecondary} onClick={() => setTag(t.value)}>
            {t.label}
          </button>
        ))}
      </div>
      <label htmlFor={`note-${questionId}`} className={`${ui.label} mt-t-sm`}>Note (optional)</label>
      <textarea id={`note-${questionId}`} className={`${ui.input} min-h-[4rem]`} value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} />
      {error && <p className={`${ui.alertError} mt-t-xs`} role="alert">{error}</p>}
      <div className="mt-t-sm flex gap-t-xs">
        <button type="button" className={ui.btnPrimary} disabled={!tag || busy} onClick={() => void save()}>{busy ? 'Saving…' : 'Save'}</button>
        <button type="button" className={ui.btnSecondary} onClick={() => setOpen(false)}>Cancel</button>
      </div>
    </fieldset>
  );
}
