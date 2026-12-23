// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));
vi.mock('@/services/noteService', () => ({ noteService: { list: vi.fn(), get: vi.fn(), save: vi.fn(), create: vi.fn(), storage: vi.fn().mockResolvedValue({ usedBytes: 0, limitBytes: 50 }) } }));
vi.mock('@/services/mistakeService', () => ({ mistakeService: { list: vi.fn() } }));
vi.mock('../StorageMeter', () => ({ default: () => null }));

import { noteService, type NoteSummary } from '@/services/noteService';
import NotesList, { groupNotes } from '../NotesList';

const n = (id: string, title: string, day: number, paperName?: string): NoteSummary => ({ id, title, updatedAt: `2026-12-${day}T10:00:00`, pageCount: 1, paperName });
const LIST = [n('1', 'Question 1(b)', 20, 'Pure Maths 2023'), n('2', 'Question 2(d)', 22, 'Stats 2022'), n('3', 'Mistakes', 21), n('4', 'Scratch', 19), n('5', 'Question 3', 18, 'Pure Maths 2023')];

beforeEach(() => vi.mocked(noteService.list).mockResolvedValue(LIST));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('notepads grouped by paper', () => {
  it('puts each paper together (newest paper first), then mistakes, then the rest', () => {
    const g = groupNotes(LIST);
    expect(g.map((x) => x.heading)).toEqual(['Stats 2022', 'Pure Maths 2023', 'My mistakes, from all papers', 'Other notepads']);
    expect(g[1].notes.map((x) => x.id)).toEqual(['1', '5']);
  });

  it('uses a plain heading when nothing belongs to a paper', () => {
    expect(groupNotes([n('4', 'Scratch', 19)]).map((x) => x.heading)).toEqual(['Notepads']);
  });

  it('renders the groups and renames a notepad from the list', async () => {
    vi.mocked(noteService.get).mockResolvedValue({ ...LIST[0], version: 4, blocks: [] });
    vi.mocked(noteService.save).mockResolvedValue({ ...LIST[0], version: 5, blocks: [] });
    render(<NotesList />);
    expect(await screen.findByRole('region', { name: 'Pure Maths 2023' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Rename Question 1(b)' }));
    fireEvent.change(screen.getByLabelText('Notepad name'), { target: { value: 'Integration practice' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save name' }));
    await waitFor(() => expect(noteService.save).toHaveBeenCalledWith('1', { title: 'Integration practice', blocks: [], version: 4 }));
  });
});

describe('one mistakes notepad per paper', () => {
  const M = (id: string, paperId: number, paperName: string) => ({ id, jobId: 'j', questionId: '1', label: '1', questionText: 'q', awarded: 0, max: 2, topic: 't', subject: 'MATHS', board: 'CIE', tag: 'CARELESS' as const, createdAt: '2026-12-20T10:00:00', paperId, paperName });

  it('offers a button per paper and makes that paper’s pad with its own title', async () => {
    const { mistakeService } = await import('@/services/mistakeService');
    vi.mocked(mistakeService.list).mockResolvedValue([M('1', 7, 'Stats 2022'), M('2', 7, 'Stats 2022'), M('3', 9, 'Pure 2023')]);
    vi.mocked(noteService.create).mockResolvedValue({ ...LIST[0], id: 'new', version: 1, blocks: [] });
    render(<NotesList />);
    fireEvent.click(await screen.findByRole('button', { name: 'Stats 2022 (2)' }));
    await waitFor(() => expect(noteService.create).toHaveBeenCalled());
    expect(vi.mocked(noteService.create).mock.calls[0][0]).toBe('Mistakes: Stats 2022');
    expect(vi.mocked(noteService.create).mock.calls[0][1]).toHaveLength(6); // two mistakes, three blocks each
  });
});
