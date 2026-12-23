// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

vi.mock('@/services/featureService', () => ({ useVideoOn: () => true }));
vi.mock('@/services/explanationService', async (orig) => {
  const real = await orig<typeof import('@/services/explanationService')>();
  return { ...real, explanationService: { latest: vi.fn(), estimate: vi.fn(), create: vi.fn(), audio: vi.fn() } };
});
vi.mock('../ExplanationPlayer', () => ({ default: ({ explanation }: { explanation: { id: string } }) => <div data-testid="player">{explanation.id}</div> }));

import { explanationService } from '@/services/explanationService';
import PaperWalkthrough, { walkthroughQuestions } from '../PaperWalkthrough';
import type { QuestionResult } from '@/types/marking';

const q = (id: string, label: string, awarded: number, max: number, flags: string[] = []): QuestionResult => ({ questionId: id, label, awarded, max, reasons: [], schemeLines: [], flags });
const latest = vi.mocked(explanationService.latest);
const estimate = vi.mocked(explanationService.estimate);
const create = vi.mocked(explanationService.create);
const price = { credits: 30, holdCredits: 45, balance: 500 };
const video = (id: string) => ({ id, questionId: 1, script: { title: 't', scenes: [] } });

beforeEach(() => {
  latest.mockReset().mockResolvedValue(null);
  estimate.mockReset().mockResolvedValue(price);
  create.mockReset();
});
afterEach(cleanup);

describe('walkthrough picks', () => {
  it('takes answered questions that lost marks, biggest loss first, at most five', () => {
    const qs = [q('1', '1', 3, 3), q('2', '2', 0, 5), q('3', '3', 4, 6), q('4', '4', 0, 1, ['NOT_SUBMITTED']), q('5', '5', 1, 6), q('6', '6', 5, 6), q('7', '7', 0, 2), q('8', '8', 2, 3)];
    const picked = walkthroughQuestions(qs).map((x) => x.label);
    expect(picked.length).toBeLessThanOrEqual(5);
    expect(picked[0]).toBe('2');
    expect(picked).not.toContain('1');
  });
});

describe('walkthrough', () => {
  it('shows the price, makes the videos one after another and lets you watch each', async () => {
    create.mockImplementation(async (b) => video(`v${b.questionId}`) as never);
    render(<PaperWalkthrough paperId={9} jobId="j1" questions={[q('1', '1(a)', 0, 5), q('2', '1(b)', 2, 4)]} />);
    const button = await screen.findByRole('button', { name: /Make 2 videos \(60 credits\)/ });
    fireEvent.click(button);
    await waitFor(() => expect(create).toHaveBeenCalledTimes(2));
    expect(create.mock.calls[0][0]).toMatchObject({ paperId: 9, questionId: 1, jobId: 'j1', maxCredits: 45 });
    await waitFor(() => expect(screen.getAllByText('Ready')).toHaveLength(2));
    fireEvent.click(screen.getByRole('button', { name: 'Play the walkthrough' }));
    expect(await screen.findByTestId('player')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Next video' }));
    expect(screen.getByTestId('player').textContent).toBe('v2');
  });

  it('reuses a video that exists and keeps going when one fails', async () => {
    latest.mockImplementation(async (_p, qid) => (qid === 1 ? (video('old') as never) : null));
    create.mockRejectedValue(new Error('The AI is busy'));
    render(<PaperWalkthrough paperId={9} jobId="j1" questions={[q('1', '1(a)', 0, 5), q('2', '1(b)', 2, 4)]} />);
    fireEvent.click(await screen.findByRole('button', { name: /Make the video \(30 credits\)/ }));
    await screen.findByText(/Not made: The AI is busy/);
    expect(create).toHaveBeenCalledTimes(1); // the one that already existed is not made again
    expect(screen.getByText('Ready')).toBeTruthy();
  });

  it('will not start when the balance cannot cover the most it could cost', async () => {
    estimate.mockResolvedValue({ credits: 30, holdCredits: 45, balance: 20 });
    render(<PaperWalkthrough paperId={9} jobId="j1" questions={[q('1', '1(a)', 0, 5)]} />);
    const b = await screen.findByRole('button', { name: /Make the video/ });
    expect((b as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText(/You need up to 45 credits/)).toBeTruthy();
  });
});
