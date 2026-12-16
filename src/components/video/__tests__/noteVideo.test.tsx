// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { explanationService } from '@/services/explanationService';
import NoteVideo from '../NoteVideo';

const MADE = { id: 'n1', questionId: null, creditsCharged: 6, script: { title: 'Quadratics', scenes: [{ say: 'Let us begin.', lines: [] }] } };

beforeEach(() => {
  vi.spyOn(explanationService, 'noteLatest').mockResolvedValue(null);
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
