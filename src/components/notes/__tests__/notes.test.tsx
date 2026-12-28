// @vitest-environment jsdom
process.env.NEXT_PUBLIC_NOTE_CHAT = '0'; // these tests are about the editor, not the side chat
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const replace = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace, push: vi.fn() }) }));
vi.mock('@/services/noteService', () => ({ noteService: { get: vi.fn(), save: vi.fn(), remove: vi.fn(), list: vi.fn(), create: vi.fn(), results: vi.fn().mockResolvedValue({}) } }));
vi.mock('@/components/workspace/PenCanvas', () => ({ default: () => <div data-testid="pad" /> }));

import { ConflictError } from '@/services/apiErrors';
import { noteService, type Note } from '@/services/noteService';
import NoteEditor, { sameInk } from '../NoteEditor';
import { serialise } from '@/components/workspace/strokes';
import { SAVE_DELAY_MS } from '../useAutosave';

const NOTE: Note = { id: 'n1', title: 'Trig', version: 3, updatedAt: '2026-12-14T10:00:00', blocks: [{ id: 'a', type: 'TEXT', text: 'first' }] };
const get = vi.mocked(noteService.get);
const save = vi.mocked(noteService.save);
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

async function open() {
  render(<NoteEditor id="n1" />);
  await wait(0);
}
async function openParts() {
  await open();
  fireEvent.click(screen.getByRole('radio', { name: 'Parts' }));
}
const type = (text: string) => fireEvent.change(screen.getByLabelText('Typed note'), { target: { value: text } });

beforeEach(() => {
  vi.useFakeTimers();
  get.mockReset().mockResolvedValue(NOTE);
  save.mockReset().mockImplementation(async (_id, body) => ({ ...NOTE, ...body, version: body.version + 1 }));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('note editor autosave', () => {
  it('saves once after typing stops, against the last version, then against the new one', async () => {
    await open();
    type('se');
    type('second');
    expect(screen.getByText('Not saved yet')).toBeTruthy();
    await wait(SAVE_DELAY_MS);
    expect(save).toHaveBeenCalledTimes(1);
    expect(save.mock.calls[0][1]).toMatchObject({ version: 3, blocks: [{ id: 'a', type: 'TEXT', text: 'second' }] });
    expect(screen.getByText('Saved')).toBeTruthy();
    type('third');
    await wait(SAVE_DELAY_MS);
    expect(save.mock.calls[1][1].version).toBe(4);
  });

  it('stops saving after a conflict and offers the newer version', async () => {
    save.mockRejectedValue(new ConflictError());
    await open();
    type('mine');
    await wait(SAVE_DELAY_MS);
    expect(screen.getByRole('alert').textContent).toContain('changed somewhere else');
    type('mine again');
    await wait(SAVE_DELAY_MS * 3);
    expect(save).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Load the newer version' }));
    await wait(0);
    expect((screen.getByLabelText('Typed note') as HTMLTextAreaElement).value).toBe('first');
  });

  it('asks before removing a block or deleting the note', async () => {
    await open();
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    fireEvent.click(screen.getByRole('button', { name: 'Keep' }));
    expect(screen.getByLabelText('Typed note')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Delete notepad' }));
    expect(noteService.remove).not.toHaveBeenCalled();
  });
});

describe('handwriting changes', () => {
  const stroke = { id: 's1', width: 3, points: [{ x: 1, y: 2, p: 0.5, t: 0 }] };
  it('a redraw is not an edit; a new or erased stroke is', () => {
    const saved = serialise([stroke], 640, 300);
    expect(sameInk(saved, [stroke])).toBe(true);
    expect(sameInk(saved, [])).toBe(false);
    expect(sameInk(saved, [stroke, { ...stroke, id: 's2' }])).toBe(false);
    expect(sameInk('', [])).toBe(true);
  });
});

describe('question-centred layout', () => {
  it('keeps a long part inside its own scrolling box, with the tools outside it', async () => {
    await openParts();
    const box = screen.getAllByTestId('note-part-body')[0];
    expect(box.className).toMatch(/overflow-y-auto/);
    expect(box.className).toMatch(/max-h-/);
    expect(box.textContent).not.toMatch(/Move up/);
  });
  it('lists each part with its marks, shows one at a time, and shows what marking found beside the question', async () => {
    const withQ: Note = { ...NOTE, blocks: [
      { id: 'a', type: 'TEXT', text: 'first' },
      { id: 'q', type: 'QUESTION', paperId: 1, questionId: 2, label: '2(a)', text: 'Solve 2x+3=11' },
    ] };
    get.mockResolvedValue(withQ);
    vi.mocked(noteService.results).mockResolvedValue({ q: { awarded: 1, max: 3, jobId: 'j1', reasons: ['You added 3 to 11.'], feedback: '', answer: '2x = 14' } });
    await openParts();
    const nav = screen.getByRole('navigation', { name: 'In this note' });
    expect(nav.textContent).toContain('2(a)');
    expect(nav.textContent).toContain('1/3');
    expect(screen.getByText('Marked result: 1 of 3 marks')).toBeTruthy();
    expect(screen.getByText('You added 3 to 11.')).toBeTruthy();
    expect(screen.getByText('2x = 14')).toBeTruthy();
    expect(screen.getByText('What you wrote')).toBeTruthy();
    expect(screen.getByLabelText('Typed note').closest('li')?.hasAttribute('hidden')).toBe(false); // first part is open
    fireEvent.click(screen.getByRole('button', { name: /2\(a\)/ }));
    expect(screen.getByLabelText('Typed note').closest('li')?.hasAttribute('hidden')).toBe(true);
  });
  it('typesets the maths in marking reasons and feedback', async () => {
    get.mockResolvedValue({ ...NOTE, blocks: [{ id: 'q', type: 'QUESTION', paperId: 1, questionId: 2, label: '1', text: 'Differentiate' }] });
    vi.mocked(noteService.results).mockResolvedValue({ q: { awarded: 1, max: 3, jobId: 'j1', reasons: ['Correct: $3x^2 - 12$'], feedback: 'Now set $x = 2$.', answer: '' } });
    await open();
    const marked = screen.getByRole('region', { name: 'Marked result' });
    expect(marked.querySelectorAll('.katex')).toHaveLength(2);
    expect(marked.textContent).not.toContain('$');
  });
});
