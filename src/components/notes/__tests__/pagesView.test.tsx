// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn() }) }));
vi.mock('@/services/noteService', () => ({ noteService: { get: vi.fn(), save: vi.fn(), remove: vi.fn(), list: vi.fn(), create: vi.fn(), results: vi.fn().mockResolvedValue({}) } }));
vi.mock('@/components/workspace/PenCanvas', () => ({ default: ({ height }: { height?: number }) => <div data-testid="pad" data-height={height} /> }));

import { noteService, type Note, type NoteBlock } from '@/services/noteService';
import NoteEditor from '../NoteEditor';

const note = (blocks: NoteBlock[]): Note => ({ id: 'n1', title: 'Pad', version: 1, updatedAt: '2026-12-23T10:00:00', blocks });
const get = vi.mocked(noteService.get);
const save = vi.mocked(noteService.save);
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const q = (id: string, label: string): NoteBlock => ({ id, type: 'QUESTION', paperId: 1, questionId: 1, label, text: 'Solve $x^2=4$' });
const ink = (id: string): NoteBlock => ({ id, type: 'INK', strokesJson: '' });

async function open(blocks: NoteBlock[]) {
  get.mockReset().mockResolvedValue(note(blocks));
  save.mockReset().mockImplementation(async (_id, body) => ({ ...note(blocks), ...body, version: body.version + 1 }));
  render(<NoteEditor id="n1" />);
  await wait(0);
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('pages view', () => {
  it('shows one A4 page at a time: the question at the top, the pad below', async () => {
    await open([q('q1', '1(a)'), ink('i1'), q('q2', '2(b)'), ink('i2')]);
    expect(screen.getByTestId('page-count').textContent).toBe('Page 1 of 2');
    const sheet = screen.getByTestId('a4-page');
    expect(sheet.className).toContain('min-h-[min(1123px,141vw)]'); // A4 at least, and it grows with what is on it
    expect(within(screen.getByTestId('page-top')).getByText(/Question 1\(a\)/)).toBeTruthy();
    expect(within(screen.getByTestId('page-writing')).getAllByTestId('pad')).toHaveLength(1);
    expect(screen.getAllByTestId('pad')).toHaveLength(1); // only this page's pad is mounted
    fireEvent.click(screen.getByRole('button', { name: 'Later page' }));
    expect(screen.getByTestId('page-count').textContent).toBe('Page 2 of 2');
    expect(within(screen.getByTestId('page-top')).getByText(/Question 2\(b\)/)).toBeTruthy();
  });

  it('adds a blank page after the last one, with a pad, and saves it', async () => {
    await open([q('q1', '1(a)'), ink('i1')]);
    fireEvent.click(screen.getByRole('button', { name: 'Add a blank page' }));
    expect(screen.getByTestId('page-count').textContent).toBe('Page 2 of 2');
    expect(within(screen.getByTestId('page-top')).getByText(/Paste in the question/)).toBeTruthy();
    expect(screen.getAllByTestId('pad')).toHaveLength(1);
    await wait(2500);
    const blocks = save.mock.calls[0][1].blocks;
    expect(blocks.map((b) => b.type)).toEqual(['QUESTION', 'INK', 'PAGE', 'INK']);
  });

  it('adds more room as another pad on the same page', async () => {
    await open([q('q1', '1(a)'), ink('i1')]);
    fireEvent.click(screen.getByRole('button', { name: 'Add more room' }));
    expect(within(screen.getByTestId('page-writing')).getAllByTestId('pad')).toHaveLength(2);
  });

  it('moves and deletes a page as a whole, after asking', async () => {
    await open([q('q1', '1(a)'), ink('i1'), q('q2', '2(b)'), ink('i2')]);
    fireEvent.click(screen.getByRole('button', { name: 'Move page later' }));
    expect(screen.getByTestId('page-count').textContent).toBe('Page 2 of 2');
    expect(within(screen.getByTestId('page-top')).getByText(/Question 1\(a\)/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Delete page' }));
    expect(screen.getByText('Delete this page and everything on it?')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Yes, remove' }));
    expect(screen.getByTestId('page-count').textContent).toBe('Page 1 of 1');
    expect(within(screen.getByTestId('page-top')).getByText(/Question 2\(b\)/)).toBeTruthy();
  });

  it('taking the question off keeps the page, with a blank top', async () => {
    await open([q('q1', '1(a)'), ink('i1')]);
    fireEvent.click(screen.getByRole('button', { name: 'Take it off this page' }));
    expect(screen.getByTestId('page-count').textContent).toBe('Page 1 of 1');
    expect(within(screen.getByTestId('page-top')).getByText(/Paste in the question/)).toBeTruthy();
  });

  it('an empty notepad offers the first page, and the Parts view is still there', async () => {
    await open([]);
    expect(screen.getByText(/no pages yet/)).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: 'Parts' }));
    expect(screen.queryByTestId('pages-view')).toBeNull();
  });
});
