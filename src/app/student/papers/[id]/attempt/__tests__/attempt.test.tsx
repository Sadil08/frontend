// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({
  paper: vi.fn(), start: vi.fn(), questions: vi.fn(), savedAnswers: vi.fn(),
  answer: vi.fn(), answerImage: vi.fn(), submit: vi.fn(), result: vi.fn(),
}));

vi.mock('next/navigation', () => ({ useParams: () => ({ id: '7' }) }));
vi.mock('@/components/v2student/legacy/StudentPage', () => ({
  default: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock('@/services/studentSchoolService', () => ({ studentSchoolService: api }));

import { ToastProvider } from '@/ui/v2';
import StudentAttemptPage from '../page';

const questions = [
  { id: 1, type: 'ESSAY', text: 'Explain gravity', marks: 4 },
  { id: 2, type: 'MCQ', text: '2+2', marks: 1, options: [{ id: 21, keyLabel: 'A', text: 'four' }] },
];

const tick = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

async function open() {
  render(<ToastProvider><StudentAttemptPage /></ToastProvider>);
  await tick(0);
}

beforeEach(() => {
  vi.useFakeTimers();
  Object.values(api).forEach((f) => f.mockReset());
  api.paper.mockResolvedValue({ id: 7, name: 'Physics', timeLimitMinutes: 30 });
  api.start.mockResolvedValue({ id: 5, status: 'IN_PROGRESS', secondsLeft: 600, startedAt: '2000-01-01T00:00:00Z' });
  api.questions.mockResolvedValue(questions);
  api.savedAnswers.mockResolvedValue([]);
  api.answer.mockResolvedValue(undefined);
  api.submit.mockResolvedValue({ id: 5, status: 'SUBMITTED' });
  api.result.mockResolvedValue({ attemptId: 5, released: false });
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

const essay = () => screen.getByLabelText('Your answer to question 1') as HTMLTextAreaElement;

describe('timed exam screen', () => {
  it('counts down from the server, not from the device clock', async () => {
    await open();
    expect(screen.getByRole('timer').getAttribute('aria-label')).toBe('Time left 10:00');
  });

  it('saves answers while the student works', async () => {
    await open();
    fireEvent.change(essay(), { target: { value: 'Mass attracts' } });
    fireEvent.click(screen.getByLabelText('A. four'));
    await tick(2000);
    expect(api.answer).toHaveBeenCalledWith(5, 1, 'Mass attracts', undefined);
    expect(api.answer).toHaveBeenCalledWith(5, 2, '', 21);
    expect(screen.getByText('All answers saved')).toBeTruthy();
  });

  it('says when an answer is not saved, and retries', async () => {
    api.answer.mockRejectedValueOnce(new Error('offline'));
    await open();
    fireEvent.change(essay(), { target: { value: 'Mass' } });
    await tick(2000);
    expect(screen.getByText(/Not saved yet/)).toBeTruthy();
    await tick(10_000);
    expect(api.answer).toHaveBeenCalledTimes(2);
    expect(screen.getByText('All answers saved')).toBeTruthy();
  });

  it('refills saved answers after a reload', async () => {
    api.savedAnswers.mockResolvedValue([
      { questionId: 1, answerText: 'Earlier text', selectedOptionId: null },
      { questionId: 2, answerText: 'A. four', selectedOptionId: 21 },
    ]);
    await open();
    expect(essay().value).toBe('Earlier text');
    expect((screen.getByLabelText('A. four') as HTMLInputElement).checked).toBe(true);
  });

  it('closes the attempt when the server says time is up', async () => {
    api.answer.mockRejectedValue({ response: { status: 409 } });
    await open();
    fireEvent.change(essay(), { target: { value: 'too late' } });
    await tick(2000);
    expect(api.submit).toHaveBeenCalledWith(5);
    expect(screen.getByRole('heading', { name: 'Submitted' })).toBeTruthy();
  });
});
