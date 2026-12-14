// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { explanationService } from '@/services/explanationService';
import ExplainQuestion from '../ExplainQuestion';

const MADE = { id: 'e1', questionId: 2, creditsCharged: 4.4, script: { title: 'Two answers', scenes: [{ say: 'First.', lines: [] }, { say: 'Next.', lines: [] }] } };
const button = () => screen.getByRole('button', { name: 'Explain with a video' }) as HTMLButtonElement;

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('AI credit price', () => {
  it('shows the price and balance before, and what was used after', async () => {
    vi.spyOn(explanationService, 'estimate').mockResolvedValue({ credits: 4.61, holdCredits: 8.17, balance: 20 });
    const create = vi.spyOn(explanationService, 'create').mockResolvedValue(MADE);
    render(<ExplainQuestion paperId={1} questionId={2} notes="" />);
    expect(await screen.findByText('About 4.61 AI credits. You have 20.')).toBeTruthy();
    expect(create).not.toHaveBeenCalled(); // nothing is spent until the student asks
    fireEvent.click(button());
    expect(await screen.findByText('Used 4.4 AI credits.')).toBeTruthy();
  });

  it('will not start when the balance does not cover it', async () => {
    vi.spyOn(explanationService, 'estimate').mockResolvedValue({ credits: 4.61, holdCredits: 8.17, balance: 2 });
    render(<ExplainQuestion paperId={1} questionId={2} notes="" />);
    await waitFor(() => expect(button().disabled).toBe(true));
    expect(screen.getByText(/You need 8.17 AI credits free/)).toBeTruthy();
  });
});
