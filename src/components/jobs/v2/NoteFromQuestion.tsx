'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button, Icon } from '@/ui/v2';
import type { QuestionResult } from '@/types/marking';
import { noteService, type NoteBlock } from '@/services/noteService';

const newId = () => (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `b${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`);

/** What the note starts with: the marks, then each lost mark in the tutor's words, then the rule to remember. */
export function lessonText(q: QuestionResult): string {
  const parts = [`Question ${q.label}: ${q.awarded} out of ${q.max} marks.`];
  const steps = (q.lesson?.steps ?? []).filter((s) => Number.isInteger(s.reason) && s.reason >= 0 && s.reason < q.reasons.length);
  for (const s of steps) {
    parts.push(`${q.reasons[s.reason]}\nWhat went wrong: ${s.wrong}\nHow to do it: ${s.fix}`);
  }
  if (steps.length === 0 && q.feedback) parts.push(q.feedback);
  if (q.lesson?.remember) parts.push(`Remember: ${q.lesson.remember}`);
  return parts.join('\n\n').slice(0, 9500);
}

/** The blocks of a new note about one question: the question itself, what to learn from it, a pad to redo it on. */
export function noteBlocks(q: QuestionResult, paperId: number): NoteBlock[] {
  return [
    { id: newId(), type: 'QUESTION', paperId, questionId: Number(q.questionId) },
    { id: newId(), type: 'TEXT', text: lessonText(q) },
    { id: newId(), type: 'INK', strokesJson: '' },
  ];
}

/** Your notepads that already hold this very question (same paper, same question), newest first. */
export async function padsWithQuestion(q: QuestionResult, paperId: number): Promise<{ id: string; title: string }[]> {
  const title = `Question ${q.label}`.slice(0, 120);
  const candidates = (await noteService.list(title)).filter((n) => n.title === title);
  const found: { id: string; title: string }[] = [];
  for (const c of candidates) {
    const note = await noteService.get(c.id);
    if (note.blocks.some((b) => b.type === 'QUESTION' && b.paperId === paperId && b.questionId === Number(q.questionId))) {
      found.push({ id: c.id, title: c.title });
    }
  }
  return found;
}

/**
 * "Work on it in a note": opens a notepad with this question, its lesson and an empty handwriting pad.
 * If you already have a notepad for this question it asks first, so you do not end up with copies.
 */
export default function NoteFromQuestion({ q, paperId }: { q: QuestionResult; paperId: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [existing, setExisting] = useState<{ id: string; title: string }[] | null>(null);

  async function make() {
    setBusy(true);
    setError(null);
    try {
      const note = await noteService.create(`Question ${q.label}`.slice(0, 120), noteBlocks(q, paperId));
      router.push(`/notes/${note.id}`);
    } catch (e) {
      setError((e as Error).message || 'We could not start the note. Please try again.');
      setBusy(false);
    }
  }

  async function start() {
    setBusy(true);
    setError(null);
    let have: { id: string; title: string }[] = [];
    try {
      have = await padsWithQuestion(q, paperId);
    } catch {
      // if we cannot look, making a new one is still fine
    }
    if (have.length === 0) return make();
    setExisting(have);
    setBusy(false);
  }

  if (existing) {
    return (
      <div role="group" aria-label="You already have a notepad for this question" className="flex flex-col gap-3 rounded-t-lg border border-line bg-surface-raised p-4" data-testid="note-exists">
        <p className="m-0 text-step-0 text-ink">You already have a notepad for question {q.label}. Open it, or start another one?</p>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => router.push(`/notes/${existing[0].id}`)} data-testid="note-open-existing">Open my notepad</Button>
          <Button variant="secondary" onClick={() => { setExisting(null); void make(); }} disabled={busy}>Make another notepad</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <Button variant="secondary" onClick={start} disabled={busy} data-testid="note-from-question">
        <Icon name="book" size={18} /> {busy ? 'Opening your note…' : 'Work on it in a note'}
      </Button>
      {error ? (
        <p role="alert" className="m-0 text-step-0 text-negative">
          {error}
        </p>
      ) : null}
    </div>
  );
}
