// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/services/noteChatService', () => ({ noteChatService: { list: vi.fn(), estimate: vi.fn(), ask: vi.fn() } }));

import { noteChatService, type ChatEstimate } from '@/services/noteChatService';
import type { NoteBlock } from '@/services/noteService';
import { NotFoundError } from '@/services/apiErrors';
import NoteChat from '../NoteChat';

const list = vi.mocked(noteChatService.list);
const estimate = vi.mocked(noteChatService.estimate);
const ask = vi.mocked(noteChatService.ask);
const BLOCKS: NoteBlock[] = [{ id: 'a', type: 'TEXT', text: 'cos x = -0.5' }, { id: 'b', type: 'INK', strokesJson: '' }];
const PRICE: ChatEstimate = { credits: 2, holdCredits: 4, balance: 20, parts: 2, pictures: 1 };
const settle = () => act(async () => {});
const button = (name: string) => screen.getByRole('button', { name }) as HTMLButtonElement;
const write = (q: string) => fireEvent.change(screen.getByLabelText('Your question'), { target: { value: q } });

beforeEach(() => {
  list.mockReset().mockResolvedValue({ messages: [], balance: 20 });
  estimate.mockReset().mockResolvedValue(PRICE);
  ask.mockReset();
});
afterEach(cleanup);

describe('ask about this note', () => {
  it('says plainly that it is not switched on, instead of a load error', async () => {
    list.mockReset().mockRejectedValue(new NotFoundError());
    render(<NoteChat noteId="n1" blocks={BLOCKS} saved />);
    await settle();
    expect(screen.getByText(/not switched on yet/)).toBeTruthy();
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
    expect(screen.getByText('About 2 AI credits. You have 20.')).toBeTruthy();
    expect(button('Ask').disabled).toBe(true);
    write('Is this right?');
    fireEvent.click(button('Ask'));
    await settle();
    expect(ask).toHaveBeenCalledWith('n1', { question: 'Is this right?', blockIds: undefined });
    expect(screen.getByText('Not quite.')).toBeTruthy();
    expect(screen.getByText('Check part 1:')).toBeTruthy();
    expect(screen.getByText('Which quadrant?')).toBeTruthy();
    expect((screen.getByLabelText('Your question') as HTMLTextAreaElement).value).toBe('');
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
    expect(ask).toHaveBeenCalledWith('n1', { question: 'why?', blockIds: ['a'] });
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
    expect(screen.getByText(/You need 4 AI credits free/)).toBeTruthy();
    expect(button('Ask').disabled).toBe(true);
  });
});
