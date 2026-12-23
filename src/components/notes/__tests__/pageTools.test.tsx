// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn() }) }));
vi.mock('@/services/noteService', () => ({ noteService: { get: vi.fn(), save: vi.fn(), remove: vi.fn(), list: vi.fn(), create: vi.fn(), results: vi.fn().mockResolvedValue({}) } }));
vi.mock('@/components/workspace/PenCanvas', () => ({ default: () => <div data-testid="pad" /> }));

import { noteService, type Note, type NoteBlock } from '@/services/noteService';
import NoteEditor from '../NoteEditor';

const q = (id: string, label: string): NoteBlock => ({ id, type: 'QUESTION', paperId: 1, questionId: 1, label, text: 'Solve' });
const ink = (id: string): NoteBlock => ({ id, type: 'INK', strokesJson: '' });
const blocks = [q('q1', '1(a)'), ink('i1'), q('q2', '2(b)'), ink('i2')];
const note = (b: NoteBlock[]): Note => ({ id: 'n1', title: 'Pad', version: 1, updatedAt: '2026-12-23T10:00:00', blocks: b });
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

async function open() {
  vi.mocked(noteService.get).mockReset().mockImplementation(async (id) => (id === 'n1' ? note(blocks) : { ...note([ink('x')]), id: 'n2', title: 'Other' }));
  vi.mocked(noteService.save).mockReset().mockImplementation(async (_i, body) => ({ ...note(blocks), ...body, version: body.version + 1 }));
  vi.mocked(noteService.list).mockReset().mockResolvedValue([{ id: 'n1', title: 'Pad', updatedAt: '' }, { id: 'n2', title: 'Other', updatedAt: '' }]);
  vi.mocked(noteService.create).mockReset().mockResolvedValue(note([]));
  render(<NoteEditor id="n1" />);
  await wait(0);
}

beforeEach(() => { vi.useFakeTimers(); localStorage.clear(); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('page tools', () => {
  it('marks a page as got it, remembers it, and jumps to one that is not', async () => {
    await open();
    fireEvent.click(screen.getByRole('button', { name: 'I have got this page' }));
    expect(screen.getByLabelText('Got it')).toBeTruthy();
    expect(JSON.parse(localStorage.getItem('edify.notepad.gotit.n1') ?? '[]')).toEqual(['q1']);
    fireEvent.click(screen.getByRole('button', { name: 'Next page I have not got' }));
    expect(screen.getByTestId('page-count').textContent).toBe('Page 2 of 2');
  });

  it('moves a page into another notepad, then takes it off this one', async () => {
    await open();
    await wait(1500); // let the notepad show as saved
    fireEvent.click(screen.getByRole('button', { name: 'Move to another notepad' }));
    await wait(0);
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'n2' } });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Move' })); });
    await wait(0);
    const sent = vi.mocked(noteService.save).mock.calls.find((c) => c[0] === 'n2');
    expect(sent?.[1].blocks.map((b) => b.id)).toEqual(['x', 'q1', 'i1']);
    expect(screen.getByTestId('page-count').textContent).toBe('Page 1 of 1');
  });
});
