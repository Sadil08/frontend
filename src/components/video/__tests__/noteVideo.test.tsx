// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { explanationService } from '@/services/explanationService';
import NoteVideo from '../NoteVideo';

const MADE = { id: 'n1', questionId: null, creditsCharged: 6, script: { title: 'Quadratics', scenes: [{ say: 'Let us begin.', lines: [] }] } };

beforeEach(() => {
  vi.spyOn(explanationService, 'noteLatest').mockResolvedValue(null);
  vi.spyOn(explanationService, 'noteAll').mockResolvedValue([]);
  vi.spyOn(explanationService, 'noteEstimate').mockResolvedValue({ credits: 7, holdCredits: 12, balance: 20 });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('a video from a note', () => {
  it('shows the price, makes the video of the saved note and says what it cost', async () => {
    const create = vi.spyOn(explanationService, 'noteCreate').mockResolvedValue(MADE);
    render(<NoteVideo noteId="abc" saved hasText />);
    await screen.findByText(/7/);
    fireEvent.click(screen.getByRole('button', { name: 'Make a video of this note' }));
    expect(await screen.findByText('Used 6 credits.')).toBeTruthy();
    expect(create).toHaveBeenCalledWith('abc', 'Sulafat', 12);
    expect(screen.getByRole('dialog').textContent).toContain('Let us begin.');
  });

  it('is off, with the reason, when the note has no typed text or is not saved yet', () => {
    const { rerender } = render(<NoteVideo noteId="abc" saved hasText={false} />);
    expect((screen.getByRole('button', { name: 'Make a video of this note' }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText(/write by hand, add a picture or add a question first/)).toBeTruthy();
    rerender(<NoteVideo noteId="abc" saved={false} hasText />);
    expect(screen.getByText(/saving/)).toBeTruthy();
  });

  it('is off when the balance cannot cover the hold', async () => {
    vi.spyOn(explanationService, 'noteEstimate').mockResolvedValue({ credits: 7, holdCredits: 12, balance: 3 });
    render(<NoteVideo noteId="abc" saved hasText />);
    await screen.findByText(/You need 7 credits/);
    expect((screen.getByRole('button', { name: 'Make a video of this note' }) as HTMLButtonElement).disabled).toBe(true);
  });
});

describe('the shelf of videos from a note', () => {
  const ITEMS = [
    { id: 'v2', title: 'Second try', createdAt: '2026-12-23T10:00:00', creditsCharged: 35 },
    { id: 'v1', title: 'Completing the square', createdAt: '2026-12-22T10:00:00', creditsCharged: 35 },
  ];

  it('lists every video, offers a new one, and opens an older one to watch', async () => {
    vi.spyOn(explanationService, 'noteAll').mockResolvedValue(ITEMS);
    const get = vi.spyOn(explanationService, 'get').mockResolvedValue(MADE);
    render(<NoteVideo noteId="abc" saved hasText />);
    expect(await screen.findByText('Your videos (2)')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Make a new video' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Watch Completing the square' }));
    await waitFor(() => expect(get).toHaveBeenCalledWith('v1'));
    expect((await screen.findByRole('dialog')).textContent).toContain('Let us begin.');
  });

  it('renames a video and asks before deleting one', async () => {
    const all = vi.spyOn(explanationService, 'noteAll').mockResolvedValue(ITEMS);
    const rename = vi.spyOn(explanationService, 'rename').mockResolvedValue({ ...ITEMS[0], title: 'Mine' });
    const remove = vi.spyOn(explanationService, 'remove').mockResolvedValue(undefined);
    render(<NoteVideo noteId="abc" saved hasText />);
    await screen.findByText('Your videos (2)');
    fireEvent.click(screen.getAllByRole('button', { name: 'Rename' })[0]);
    fireEvent.change(screen.getByLabelText('Video name'), { target: { value: 'Mine' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save name' }));
    await waitFor(() => expect(rename).toHaveBeenCalledWith('v2', 'Mine'));
    fireEvent.click(screen.getAllByRole('button', { name: 'Delete' })[1]);
    expect(remove).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Delete video' }));
    await waitFor(() => expect(remove).toHaveBeenCalledWith('v1'));
    await waitFor(() => expect(all.mock.calls.length).toBeGreaterThan(2));
  });
});
