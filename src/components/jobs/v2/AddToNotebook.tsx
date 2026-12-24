'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Button, Callout, Icon, useToast } from '@/ui/v2';
import { mistakeService } from '@/services/mistakeService';
import type { MistakeTag } from '@/types/marking';
import { nextSegmentIndex } from '@/ui/v2/SegmentedControl';
import { TAGS } from '../SaveToNotebook';

/**
 * "Add to notebook" for one question with marks lost: cause (careless / concept / method / time) + optional note.
 * The API is idempotent per user, job and question, so a second save only updates the tag and note.
 */
export default function AddToNotebook({ jobId, questionId, label, saved, onSaved, startOpen = false }: { jobId: string; questionId: string; label: string; saved: boolean; onSaved: () => void; startOpen?: boolean }) {
  const [open, setOpen] = useState(startOpen);
  // the row's own "Add to notebook" button asks for the form to be open here
  useEffect(() => {
    if (startOpen) setOpen(true);
  }, [startOpen]);
  const [tag, setTag] = useState<MistakeTag | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const group = useRef<HTMLDivElement>(null);
  const toast = useToast();
  const form = useRef<HTMLFieldSetElement>(null);

  // The form opens where the button was, often below the visible part of the side panel:
  // bring it into view so the click visibly does something.
  useEffect(() => {
    if (!open) return;
    form.current?.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
    group.current?.querySelector<HTMLElement>('[role="radio"]')?.focus({ preventScroll: true });
  }, [open]);

  async function save() {
    if (!tag) return;
    setBusy(true);
    setError(null);
    try {
      await mistakeService.create({ jobId, questionId, tag, ...(note.trim() ? { note: note.trim() } : {}) });
      onSaved();
      setOpen(false);
      toast.push({ title: `Question ${label} added to your notebook`, tone: 'positive' });
    } catch (e) {
      setError((e as Error).message || 'We could not save that. Please try again.');
    }
    setBusy(false);
  }

  if (saved) {
    return (
      <p role="status" className="flex flex-wrap items-center gap-2 text-step-0 font-semibold text-positive" data-testid="notebook-saved">
        <Icon name="tick" size={18} strokeWidth={3} />
        <span>Added to your notebook.</span>
        <Link href="/notebook" className="inline-flex min-h-[44px] items-center text-accent underline underline-offset-2" data-inline-link>
          Open notebook
        </Link>
      </p>
    );
  }
  if (!open) {
    return (
      <Button variant="secondary" onClick={() => setOpen(true)} aria-label={`Add question ${label} to notebook`} data-testid="add-to-notebook">
        <Icon name="book" size={18} /> Add to notebook
      </Button>
    );
  }
  const idx = TAGS.findIndex((t) => t.value === tag);
  return (
    <fieldset ref={form} className="flex flex-col gap-3 rounded-t-md border border-line-strong p-3" data-testid="notebook-form">
      <legend className="px-1 text-step-0 font-semibold">What kind of mistake was it?</legend>
      <div
        ref={group}
        role="radiogroup"
        aria-label="Mistake type"
        className="flex flex-wrap gap-2"
        onKeyDown={(e) => {
          // nothing chosen yet: the first arrow lands on the first (or, going back, the last) cause
          const next = idx < 0 && ['ArrowRight', 'ArrowDown'].includes(e.key) ? 0 : idx < 0 && ['ArrowLeft', 'ArrowUp'].includes(e.key) ? TAGS.length - 1 : nextSegmentIndex(Math.max(idx, 0), e.key, TAGS.length);
          if (next === null) return;
          e.preventDefault();
          setTag(TAGS[next].value);
          group.current?.querySelector<HTMLElement>(`[data-tag="${TAGS[next].value}"]`)?.focus();
        }}
      >
        {TAGS.map((t, n) => {
          const on = tag === t.value;
          return (
            <button
              key={t.value}
              type="button"
              role="radio"
              data-tag={t.value}
              aria-checked={on}
              tabIndex={on || (tag === null && n === 0) ? 0 : -1}
              title={t.hint}
              onClick={() => setTag(t.value)}
              className={`v2-focus v2-state inline-flex min-h-[44px] items-center gap-1.5 rounded-t-pill border px-3 text-step-0 font-semibold ${on ? 'border-accent bg-accent-soft text-accent-strong' : 'border-line-strong bg-surface-raised text-ink hover:bg-surface-sunken'}`}
            >
              {on ? <Icon name="tick" size={16} strokeWidth={3} /> : null}
              {t.label}
            </button>
          );
        })}
      </div>
      <label className="flex flex-col gap-1 text-step-0 font-semibold">
        Note (optional)
        <textarea
          value={note}
          maxLength={500}
          onChange={(e) => setNote(e.target.value)}
          className="v2-focus min-h-[5rem] w-full rounded-t-sm border border-line-strong bg-surface-sunken p-3 text-[16px] font-normal text-ink"
        />
      </label>
      {error ? <Callout tone="pen" title="Not saved">{error}</Callout> : null}
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => void save()} disabled={!tag} loading={busy} loadingLabel="Saving">
          Save to notebook
        </Button>
        <Button variant="quiet" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </fieldset>
  );
}
