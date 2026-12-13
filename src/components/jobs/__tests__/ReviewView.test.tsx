// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';

vi.mock('@/services/jobService', () => ({ jobService: { getReview: vi.fn(), submitReview: vi.fn() } }));
import ReviewView from '../ReviewView';
import { jobService } from '@/services/jobService';

const getReview = jobService.getReview as unknown as ReturnType<typeof vi.fn>;
const submit = jobService.submitReview as unknown as ReturnType<typeof vi.fn>;

const review = {
  items: [
    { questionId: 'q1', label: '1', imageUrl: '/api/uploads/f1/content?sig=1', transcript: 'y = 2x', confidence: 0.9, doubts: [] },
    { questionId: 'q2', label: '2(a)', imageUrl: null, transcript: 'area = x3 + 1', doubts: [
      { id: 'd1', text: 'x3', prompt: 'Is this x² or x³?', options: ['x²', 'x³'] },
      { id: 'd2', text: '1', prompt: 'Is this 1 or l?', options: ['1', 'l'] },
    ] },
  ],
};

beforeEach(() => { vi.resetAllMocks(); getReview.mockResolvedValue(review); });
afterEach(cleanup);

describe('ReviewView', () => {
  it('shows items with doubts first, with prompts, options and the counter', async () => {
    render(<ReviewView jobId="j1" onSubmitted={vi.fn()} />);
    const cards = await screen.findAllByTestId('review-item');
    expect(within(cards[0]).getByText('Question 2(a)')).toBeTruthy();
    expect(within(cards[1]).getByText('Question 1')).toBeTruthy();
    expect(screen.getByText('Is this x² or x³?')).toBeTruthy();
    expect(screen.getByTestId('doubts-left').textContent).toBe('2 doubts left');
    expect(screen.getByAltText('Your answer to question 1').getAttribute('src')).toMatch(/\/api\/uploads\/f1\/content/);
    expect(screen.getByRole('note').textContent).toMatch(/marked as unclear/);
  });

  it('resolving by option or free text updates the transcript and the counter', async () => {
    render(<ReviewView jobId="j1" onSubmitted={vi.fn()} />);
    await screen.findAllByTestId('review-item');
    fireEvent.click(screen.getByRole('button', { name: 'x²' }));
    expect((screen.getByLabelText(/What we read/, { selector: '#tr-q2' }) as HTMLTextAreaElement).value).toBe('area = x² + 1');
    expect(screen.getByTestId('doubts-left').textContent).toBe('1 doubt left');
    fireEvent.change(screen.getByLabelText('Or type what it says', { selector: '#free-d2' }), { target: { value: 'one' } });
    fireEvent.click(screen.getAllByRole('button', { name: 'Use this' })[1]);
    expect(screen.getByTestId('doubts-left').textContent).toBe('No doubts left');
    expect(screen.queryByRole('note')).toBeNull();
  });

  it('submits transcripts and resolvedDoubtIds, then reports back', async () => {
    submit.mockResolvedValue(undefined);
    const done = vi.fn();
    render(<ReviewView jobId="j1" onSubmitted={done} />);
    await screen.findAllByTestId('review-item');
    fireEvent.click(screen.getByRole('button', { name: 'x²' }));
    fireEvent.change(screen.getByLabelText(/What we read/, { selector: '#tr-q1' }), { target: { value: 'y = 3x' } });
    fireEvent.click(screen.getByRole('button', { name: 'Looks right, mark it' }));
    await waitFor(() => expect(done).toHaveBeenCalled());
    expect(submit).toHaveBeenCalledWith('j1', [
      { questionId: 'q1', transcript: 'y = 3x', resolvedDoubtIds: [] },
      { questionId: 'q2', transcript: 'area = x² + 1', resolvedDoubtIds: ['d1'] },
    ]);
  });

  it('shows an error and keeps the form when submitting fails', async () => {
    submit.mockRejectedValue(new Error('Nope'));
    const done = vi.fn();
    render(<ReviewView jobId="j1" onSubmitted={done} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Looks right, mark it' }));
    expect((await screen.findByRole('alert')).textContent).toBe('Nope');
    expect(done).not.toHaveBeenCalled();
    expect((screen.getByRole('button', { name: 'Looks right, mark it' }) as HTMLButtonElement).disabled).toBe(false);
  });
});

describe('ReviewView RV3 fixes', () => {
  it('M1: picking a different option for the same doubt replaces the first choice in the transcript', async () => {
    render(<ReviewView jobId="j1" onSubmitted={vi.fn()} />);
    await screen.findAllByTestId('review-item');
    const tr = () => (screen.getByLabelText(/What we read/, { selector: '#tr-q2' }) as HTMLTextAreaElement).value;
    fireEvent.click(screen.getByRole('button', { name: 'x²' }));
    expect(tr()).toBe('area = x² + 1');
    fireEvent.click(screen.getByRole('button', { name: 'x³' }));
    expect(tr()).toBe('area = x³ + 1');
    expect(screen.getByText(/Resolved: x³/)).toBeTruthy();
    expect(screen.getByTestId('doubts-left').textContent).toBe('1 doubt left');
  });

  it('M1: two doubts with the same snippet each change their own spot', async () => {
    getReview.mockResolvedValue({ items: [{ questionId: 'q9', label: '9', imageUrl: null, transcript: '? + 3 = ?', doubts: [
      { id: 'a', text: '?', prompt: 'First?', options: ['5'] },
      { id: 'b', text: '?', prompt: 'Second?', options: ['7'] },
    ] }] });
    render(<ReviewView jobId="j1" onSubmitted={vi.fn()} />);
    await screen.findAllByTestId('review-item');
    fireEvent.click(screen.getByRole('button', { name: '7' }));
    fireEvent.click(screen.getByRole('button', { name: '5' }));
    expect((screen.getByLabelText(/What we read/) as HTMLTextAreaElement).value).toBe('5 + 3 = 7');
  });

  it('M1: a doubt whose text the student deleted is not counted as resolved', async () => {
    render(<ReviewView jobId="j1" onSubmitted={vi.fn()} />);
    await screen.findAllByTestId('review-item');
    fireEvent.change(screen.getByLabelText(/What we read/, { selector: '#tr-q2' }), { target: { value: 'something else entirely' } });
    fireEvent.click(screen.getByRole('button', { name: 'x²' }));
    expect(screen.getByTestId('doubts-left').textContent).toBe('2 doubts left');
    expect(screen.getAllByRole('alert')[0].textContent).toMatch(/could not find that spot/);
  });

  it('M2: every page of a multi-photo answer is shown', async () => {
    getReview.mockResolvedValue({ items: [{ questionId: 'q1', label: '1', imageUrl: '/a', imageUrls: ['/a', '/b', '/c'], transcript: 't', doubts: [] }] });
    render(<ReviewView jobId="j1" onSubmitted={vi.fn()} />);
    await screen.findAllByTestId('review-item');
    expect(screen.getByAltText('Your answer to question 1, page 1 of 3')).toBeTruthy();
    expect(screen.getByAltText('Your answer to question 1, page 3 of 3')).toBeTruthy();
  });

  it('a 409 "not waiting for review" on submit moves on to the real job state instead of showing an error', async () => {
    const { JobNotWaitingError } = await import('@/services/apiErrors');
    submit.mockRejectedValue(new JobNotWaitingError());
    const done = vi.fn();
    render(<ReviewView jobId="j1" onSubmitted={done} />);
    await screen.findAllByTestId('review-item');
    fireEvent.click(screen.getByRole('button', { name: 'Looks right, mark it' }));
    await waitFor(() => expect(done).toHaveBeenCalled());
  });
});
