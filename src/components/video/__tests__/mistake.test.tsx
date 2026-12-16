// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { explanationService } from '@/services/explanationService';
import ExplainQuestion from '../ExplainQuestion';

const MADE = { id: 'm1', questionId: 2, creditsCharged: 8, script: { title: 'Where it slipped', scenes: [{ say: 'You did well here.', lines: [] }] } };

beforeEach(() => {
  vi.spyOn(explanationService, 'latest').mockResolvedValue(null);
  vi.spyOn(explanationService, 'estimate').mockResolvedValue({ credits: 7, holdCredits: 12, balance: 20 });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('the mistake video on a marked result', () => {
  it('asks about, and makes, the video for that marking run, and never sends the typed notes', async () => {
    const create = vi.spyOn(explanationService, 'create').mockResolvedValue(MADE);
    render(<ExplainQuestion paperId={1} questionId={2} notes="my note" jobId="job-9" />);
    expect(screen.queryByText('Let the AI read my typed notes')).toBeNull();
    fireEvent.click(await screen.findByRole('button', { name: 'Show me where I went wrong, with a video' }));
    expect(await screen.findByText('Used 8 AI credits.')).toBeTruthy();
    expect(create).toHaveBeenCalledWith({ paperId: 1, questionId: 2, notes: undefined, jobId: 'job-9', voice: 'Sulafat', maxCredits: 12 });
    expect(explanationService.estimate).toHaveBeenCalledWith({ paperId: 1, questionId: 2, notes: undefined, jobId: 'job-9' });
    expect(explanationService.latest).toHaveBeenCalledWith(1, 2, 'job-9');
    // The new video opens in its own dialog, not squeezed into the side panel, and can be opened again.
    expect(screen.getByRole('dialog').textContent).toContain('You did well here.');
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Watch the video' }));
    expect(screen.getByRole('dialog')).toBeTruthy();
  });
});
