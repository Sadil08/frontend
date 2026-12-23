// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/services/noteChatService', () => ({ noteChatService: { estimate: vi.fn(), ask: vi.fn() } }));
import { NotFoundError } from '@/services/apiErrors';
import { noteChatService } from '@/services/noteChatService';
import PageCheck, { CHECK_QUESTION } from '../PageCheck';

const estimate = vi.mocked(noteChatService.estimate);
const ask = vi.mocked(noteChatService.ask);
const price = { credits: 12, holdCredits: 18, balance: 100, parts: 2, pictures: 1 };

beforeEach(() => {
  estimate.mockReset();
  ask.mockReset();
});
afterEach(cleanup);

const show = (saved = true) => render(<PageCheck noteId="n1" blockIds={['q', 'i']} saved={saved} />);

describe('PageCheck', () => {
  it('shows the price first, asks only after the student confirms, then shows the lines to fix', async () => {
    estimate.mockResolvedValue(price);
    ask.mockResolvedValue({ balance: 88, message: { id: 'm', question: CHECK_QUESTION, answer: 'Your method is right.', mistakes: [{ part: 2, quote: 's = 13.0', why: 'It should be $13.1$.' }], followUp: 'Try the t value again.', creditsCharged: 12 } });
    show();
    fireEvent.click(screen.getByRole('button', { name: 'Check this page with AI' }));
    await screen.findByText(/costs about 12 credits/);
    expect(ask).not.toHaveBeenCalled();
    expect(estimate).toHaveBeenCalledWith('n1', { question: CHECK_QUESTION, blockIds: ['q', 'i'] });
    fireEvent.click(screen.getByRole('button', { name: 'Check this page' }));
    await screen.findByTestId('page-check-result');
    expect(ask).toHaveBeenCalledWith('n1', { question: CHECK_QUESTION, blockIds: ['q', 'i'], maxCredits: 18 });
    expect(screen.getByText('Your method is right.')).toBeTruthy();
    expect(screen.getByLabelText('Lines to fix').textContent).toContain('13.0');
    expect(screen.getByText(/cost 12 credits/)).toBeTruthy();
  });

  it('says so, and offers nothing to pay for, when the check is not switched on', async () => {
    estimate.mockRejectedValue(new NotFoundError());
    show();
    fireEvent.click(screen.getByRole('button', { name: 'Check this page with AI' }));
    await screen.findByText(/not switched on yet/);
    expect(ask).not.toHaveBeenCalled();
  });

  it('does not let a student with too few credits start it', async () => {
    estimate.mockResolvedValue({ ...price, balance: 5 });
    show();
    fireEvent.click(screen.getByRole('button', { name: 'Check this page with AI' }));
    await screen.findByText(/not have enough credits/);
    expect((screen.getByRole('button', { name: 'Check this page' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('waits for the page to be saved, because the server reads the saved copy', () => {
    show(false);
    expect((screen.getByRole('button', { name: 'Check this page with AI' }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText(/Saving your page first/)).toBeTruthy();
  });

  it('a failed check says it was not charged and lets the student try again', async () => {
    estimate.mockResolvedValue(price);
    ask.mockRejectedValue(new Error('The check did not finish. You were not charged.'));
    show();
    fireEvent.click(screen.getByRole('button', { name: 'Check this page with AI' }));
    await screen.findByText(/costs about/);
    fireEvent.click(screen.getByRole('button', { name: 'Check this page' }));
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('not charged'));
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
  });
});
