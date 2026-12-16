// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { explanationService } from '@/services/explanationService';
import ExplainQuestion from '../ExplainQuestion';

const MADE = { id: 'e1', questionId: 2, creditsCharged: 4.4, script: { title: 'Two answers', scenes: [{ say: 'First.', lines: [] }, { say: 'Next.', lines: [] }] } };
const button = () => screen.getByRole('button', { name: 'Explain with a video' }) as HTMLButtonElement;

beforeEach(() => {
  vi.spyOn(explanationService, 'latest').mockResolvedValue(null);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('AI credit price', () => {
  it('shows the price and balance before, and what was used after', async () => {
    vi.spyOn(explanationService, 'estimate').mockResolvedValue({ credits: 4.61, holdCredits: 8.17, balance: 20 });
    const create = vi.spyOn(explanationService, 'create').mockResolvedValue(MADE);
    render(<ExplainQuestion paperId={1} questionId={2} notes="" />);
    expect(await screen.findByText('About 4.61 AI credits, never more than 8.17. You have 20.')).toBeTruthy();
    expect(create).not.toHaveBeenCalled(); // nothing is spent until the student asks
    fireEvent.click(button());
    expect(await screen.findByText('Used 4.4 AI credits.')).toBeTruthy();
    // the maximum that was on screen goes with the order, so the server cannot start anything dearer
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ maxCredits: 8.17 }));
  });

  it('will not start when the balance does not cover it', async () => {
    vi.spyOn(explanationService, 'estimate').mockResolvedValue({ credits: 4.61, holdCredits: 8.17, balance: 2 });
    render(<ExplainQuestion paperId={1} questionId={2} notes="" />);
    await waitFor(() => expect(button().disabled).toBe(true));
    expect(screen.getByText(/You need 8.17 AI credits free/)).toBeTruthy();
  });

  it('shows a video made earlier without charging again', async () => {
    vi.spyOn(explanationService, 'estimate').mockResolvedValue({ credits: 4.61, holdCredits: 8.17, balance: 20 });
    vi.spyOn(explanationService, 'latest').mockResolvedValue(MADE);
    const create = vi.spyOn(explanationService, 'create');
    render(<ExplainQuestion paperId={1} questionId={2} notes="" />);
    expect(await screen.findByRole('button', { name: 'Make a new video' })).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull(); // an old video waits to be asked for
    fireEvent.click(screen.getByRole('button', { name: 'Watch the video' }));
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(screen.getByText('First.')).toBeTruthy();
    expect(screen.queryByText('Used 4.4 AI credits.')).toBeNull();
    expect(create).not.toHaveBeenCalled();
  });
});
