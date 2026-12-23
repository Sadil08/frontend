// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/services/noteChatService', () => ({ noteChatService: { list: vi.fn(), estimate: vi.fn(), ask: vi.fn(), report: vi.fn() } }));

import { noteChatService, type ChatEstimate } from '@/services/noteChatService';
import type { NoteBlock } from '@/services/noteService';
import { NotFoundError } from '@/services/apiErrors';
import NoteChat, { AUTO_DELAY_MS, AUTO_MAX } from '../NoteChat';

const list = vi.mocked(noteChatService.list);
const estimate = vi.mocked(noteChatService.estimate);
const ask = vi.mocked(noteChatService.ask);
const report = vi.mocked(noteChatService.report);
const BLOCKS: NoteBlock[] = [{ id: 'a', type: 'TEXT', text: 'cos x = -0.5' }, { id: 'b', type: 'INK', strokesJson: '' }];
const PRICE: ChatEstimate = { credits: 2, holdCredits: 4, balance: 20, parts: 2, pictures: 1 };
const settle = () => act(async () => {});
const button = (name: string) => screen.getByRole('button', { name }) as HTMLButtonElement;
const write = (q: string) => fireEvent.change(screen.getByLabelText('Your question'), { target: { value: q } });

beforeEach(() => {
  list.mockReset().mockResolvedValue({ messages: [], balance: 20 });
  estimate.mockReset().mockResolvedValue(PRICE);
  ask.mockReset();
  report.mockReset();
});
afterEach(cleanup);

describe('ask about this note', () => {
  it('hides itself, and says so to the page, when the backend has it switched off', async () => {
    list.mockReset().mockRejectedValue(new NotFoundError());
    const gone = vi.fn();
    const { container } = render(<NoteChat noteId="n1" blocks={BLOCKS} saved onUnavailable={gone} />);
    await settle();
    expect(gone).toHaveBeenCalled();
    expect(screen.queryByText(/not switched on yet/)).toBeNull(); // the panel simply is not there
    expect(container.textContent).toBe('');
    expect(screen.queryByText(/could not load/)).toBeNull();
    expect(screen.queryByLabelText('Your question')).toBeNull();
  });

  it('shows the price first, then the answer with the mistake it found', async () => {
    ask.mockResolvedValue({
      balance: 18,
      message: { id: 'm1', question: 'Is this right?', answer: 'Not quite.', mistakes: [{ part: 1, quote: 'x = 60', why: 'Cosine is negative there.' }], followUp: 'Which quadrant?', creditsCharged: 1.3 },
    });
    render(<NoteChat noteId="n1" blocks={BLOCKS} saved />);
    await settle();
    expect(screen.getByText('2 credits, never more than 4. You have 20.')).toBeTruthy();
    expect(button('Ask').disabled).toBe(true);
    write('Is this right?');
    fireEvent.click(button('Ask'));
    await settle();
    expect(ask).toHaveBeenCalledWith('n1', { question: 'Is this right?', blockIds: undefined, maxCredits: 4 });
    expect(screen.getByText('Not quite.')).toBeTruthy();
    expect(screen.getByText('Check part 1:')).toBeTruthy();
    expect(screen.getByText('Which quadrant?')).toBeTruthy();
    expect((screen.getByLabelText('Your question') as HTMLTextAreaElement).value).toBe('');
  });

  it('keeps the conversation inside its own scrolling box', () => {
    const view = render(<NoteChat noteId="n1" blocks={BLOCKS} saved />);
    expect(view.container.querySelector('ol')!.className).toMatch(/max-h-\S+.*overflow-y-auto/);
  });
  it('sends only the ticked parts, and keeps the question when it fails', async () => {
    ask.mockRejectedValue(new Error('The answer could not be made, so nothing was charged. Try again.'));
    render(<NoteChat noteId="n1" blocks={BLOCKS} saved />);
    await settle();
    fireEvent.click(screen.getByLabelText('Part 2: Handwriting'));
    await settle();
    expect(estimate).toHaveBeenLastCalledWith('n1', { question: '', blockIds: ['a'] });
    write('why?');
    fireEvent.click(button('Ask'));
    await settle();
    expect(ask).toHaveBeenCalledWith('n1', { question: 'why?', blockIds: ['a'], maxCredits: 4 });
    expect(screen.getByRole('alert').textContent).toContain('nothing was charged');
    expect((screen.getByLabelText('Your question') as HTMLTextAreaElement).value).toBe('why?');
  });

  it('cannot ask before the note is saved or without enough credits', async () => {
    const view = render(<NoteChat noteId="n1" blocks={BLOCKS} saved={false} />);
    await settle();
    write('why?');
    expect(button('Ask').disabled).toBe(true);
    expect(estimate).not.toHaveBeenCalled();
    estimate.mockResolvedValue({ ...PRICE, balance: 1 });
    view.rerender(<NoteChat noteId="n1" blocks={BLOCKS} saved />);
    await settle();
    expect(screen.getByText(/You need 2 credits/)).toBeTruthy();
    expect(button('Ask').disabled).toBe(true);
  });
});

const MSG = (id: string, part: number | null = 1) => ({
  balance: 18,
  message: { id, question: 'Is this right?', answer: 'Not quite.', mistakes: [{ part, quote: 'x = 60', why: 'Cosine is negative there.' }], followUp: '', creditsCharged: 1 },
});

describe('report this answer', () => {
  it('asks what was wrong, sends it, and then says thank you instead of offering it again', async () => {
    list.mockReset().mockResolvedValue({ messages: [MSG('m1').message], balance: 20 });
    report.mockResolvedValue(undefined);
    render(<NoteChat noteId="n1" blocks={BLOCKS} saved />);
    await settle();
    fireEvent.click(button('Report this answer'));
    fireEvent.change(screen.getByLabelText(/What was wrong/), { target: { value: 'wrong sign' } });
    fireEvent.click(button('Send report'));
    await settle();
    expect(report).toHaveBeenCalledWith('n1', 'm1', 'wrong sign');
    expect(screen.getByText(/We will look at this answer/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Report this answer' })).toBeNull();
  });

  it('can be cancelled, and a failed report keeps the form open with the error', async () => {
    list.mockReset().mockResolvedValue({ messages: [MSG('m1').message], balance: 20 });
    report.mockRejectedValue(new Error('Please try again.'));
    render(<NoteChat noteId="n1" blocks={BLOCKS} saved />);
    await settle();
    fireEvent.click(button('Report this answer'));
    fireEvent.click(button('Send report'));
    await settle();
    expect(screen.getByRole('alert').textContent).toContain('Please try again.');
    fireEvent.click(button('Cancel'));
    expect(screen.getByRole('button', { name: 'Report this answer' })).toBeTruthy();
  });
});

describe('the mark scheme under a mistake', () => {
  const QUESTION_BLOCKS: NoteBlock[] = [{ id: 'q', type: 'QUESTION', paperId: 1, questionId: 2, label: '2(a)' }];
  const RESULT = { awarded: 0, max: 2, jobId: 'job9', reasons: ['M1 for substituting x = 7'], feedback: '', answer: '' };

  it('shows the lost-mark lines and a link to the marked paper for a marked question', async () => {
    list.mockReset().mockResolvedValue({ messages: [MSG('m1').message], balance: 20 });
    render(<NoteChat noteId="n1" blocks={QUESTION_BLOCKS} saved results={{ q: RESULT }} />);
    await settle();
    expect(screen.getByText('Marked 0 of 2')).toBeTruthy();
    expect(screen.getByText('M1 for substituting x = 7')).toBeTruthy();
    expect((screen.getByText(/See the mark scheme lines/) as HTMLAnchorElement).getAttribute('href')).toBe('/jobs/job9');
  });

  it('shows nothing extra for a part that has no marked result', async () => {
    list.mockReset().mockResolvedValue({ messages: [MSG('m1').message], balance: 20 });
    render(<NoteChat noteId="n1" blocks={BLOCKS} saved results={{ q: RESULT }} />);
    await settle();
    expect(screen.queryByText(/Marked 0 of 2/)).toBeNull();
  });
});

describe('check as I write', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });
  const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
  const typed = (text: string): NoteBlock[] => [{ id: 'a', type: 'TEXT', text }];

  it('is off until chosen, then checks only what changed, after the note saved and went quiet', async () => {
    ask.mockResolvedValue(MSG('m2'));
    const { rerender } = render(<NoteChat noteId="n1" blocks={typed('x = 4')} saved />);
    await settle();
    await wait(AUTO_DELAY_MS + 100);
    expect(ask).not.toHaveBeenCalled(); // off
    fireEvent.click(screen.getByLabelText(/Check my typing as I write/));
    await wait(AUTO_DELAY_MS + 100);
    expect(ask).not.toHaveBeenCalled(); // nothing changed since it was switched on
    rerender(<NoteChat noteId="n1" blocks={typed('x = 4, so y = 9')} saved={false} />);
    await wait(AUTO_DELAY_MS + 100);
    expect(ask).not.toHaveBeenCalled(); // not saved yet
    rerender(<NoteChat noteId="n1" blocks={typed('x = 4, so y = 9')} saved />);
    await wait(AUTO_DELAY_MS - 100);
    expect(ask).not.toHaveBeenCalled(); // still inside the pause
    await wait(300);
    expect(estimate).toHaveBeenCalledWith('n1', expect.objectContaining({ blockIds: ['a'], question: expect.stringContaining('only this new working') }));
    expect(ask).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Not quite.')).toBeTruthy();
    await wait(AUTO_DELAY_MS * 2);
    expect(ask).toHaveBeenCalledTimes(1); // same text: not asked again
  });

  it('stops by itself when credits run short, and never goes beyond its limit', async () => {
    estimate.mockReset().mockResolvedValue({ ...PRICE, balance: 1 });
    const { rerender } = render(<NoteChat noteId="n1" blocks={typed('a')} saved />);
    await settle();
    fireEvent.click(screen.getByLabelText(/Check my typing as I write/));
    rerender(<NoteChat noteId="n1" blocks={typed('ab')} saved />);
    await wait(AUTO_DELAY_MS + 100);
    expect(ask).not.toHaveBeenCalled();
    expect(screen.getByText(/Automatic checking stopped: you do not have enough/)).toBeTruthy();
    expect((screen.getByLabelText(/Check my typing as I write/) as HTMLInputElement).checked).toBe(false);

    estimate.mockReset().mockResolvedValue(PRICE);
    ask.mockResolvedValue(MSG('m3'));
    fireEvent.click(screen.getByLabelText(/Check my typing as I write/));
    for (let i = 0; i < AUTO_MAX + 2; i++) {
      rerender(<NoteChat noteId="n1" blocks={typed('ab' + 'c'.repeat(i + 1))} saved />);
      await wait(AUTO_DELAY_MS + 100);
    }
    expect(ask).toHaveBeenCalledTimes(AUTO_MAX);
  });
});
