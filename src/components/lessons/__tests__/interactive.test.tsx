// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const { auth, api } = vi.hoisted(() => ({ auth: { user: null as null | { id: number } }, api: { work: vi.fn(), finishPart: vi.fn(), mark: vi.fn() } }));
vi.mock('@/services/studyService', () => ({ studyService: api }));
vi.mock('@/context/AuthContext', () => ({ useAuth: () => ({ user: auth.user, loading: false }) }));

import InteractiveLesson from '../interactive/InteractiveLesson';
import Written from '../interactive/Written';
import type { StudyLessonContent } from '@/services/studyService';

const lesson: StudyLessonContent = {
  title: 't', summary: 's', minutes: 25, goals: [], notes: [], formulae: [], worked: [], traps: [], steps: [],
  practice: [{ question: 'Express x² + 2x', answer: '(x + 1)² − 1', solution: ['half of 2'], level: 'easy' }],
  exam: [{ question: 'Exam one', scheme: [{ marks: 1, text: 'a' }, { marks: 2, text: 'b' }] }],
};

afterEach(() => { cleanup(); vi.clearAllMocks(); auth.user = null; localStorage.clear(); });

describe('interactive lesson', () => {
  it('lets a visitor try the first two parts, then asks for an account', () => {
    render(<InteractiveLesson lesson={lesson} subject="cambridge-p1" slug="01" />);
    fireEvent.click(screen.getByRole('button', { name: '−4' }));
    expect(screen.getByText('Good instinct. Now see why.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Build it' }));
    expect(screen.getByText('Sign in to carry on')).toBeTruthy();
    expect(api.work).not.toHaveBeenCalled();
  });

  it('opens the next part once the picture has been shown', () => {
    render(<InteractiveLesson lesson={lesson} subject="cambridge-p1" slug="01" />);
    fireEvent.click(screen.getByRole('button', { name: 'See it' }));
    const next = () => screen.getByRole('button', { name: 'Next: Build it →' }) as HTMLButtonElement;
    expect(next().disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Show the whole picture' }));
    expect(next().disabled).toBe(false);
  });

  it('sends what a visitor finished to the account after sign-in', async () => {
    localStorage.setItem('lesson-parts:cambridge-p1/01', '["guess"]');
    auth.user = { id: 1 };
    api.finishPart.mockResolvedValue(undefined);
    api.work.mockResolvedValue({ attemptsAllowed: 2, marked: ['p0'], parts: ['guess', 'see'], questions: {} });
    render(<InteractiveLesson lesson={lesson} subject="cambridge-p1" slug="01" />);
    await waitFor(() => expect(screen.getByRole('button', { name: '✓ See it' })).toBeTruthy());
    expect(api.finishPart).toHaveBeenCalledWith('cambridge-p1', '01', 'guess');
  });

  it('gives a notepad, not the AI, for a question that is checked by the student', () => {
    render(<Written lesson={lesson} subject="a" slug="b" onMarked={() => {}} work={{ attemptsAllowed: 2, marked: ['p0'], parts: [], questions: {} }} />);
    fireEvent.click(screen.getByRole('button', { name: '2' })); // the exam-style question is not marked by the AI
    expect(screen.getByText(/check it yourself/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Mark my work' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Work it out here first' }));
    expect(screen.getByText(/not marked and stays on this device/)).toBeTruthy();
  });

  it('puts a notepad under a multiple choice question', () => {
    render(<InteractiveLesson lesson={lesson} subject="cambridge-p1" slug="01" />);
    expect(screen.getByRole('button', { name: 'Work it out here first' })).toBeTruthy();
  });

  it('shows hostile marking text as plain text: no link, no image, no script', () => {
    const last = {
      awarded: 0, max: 1,
      lines: ['$\\href{javascript:alert(1)}{click}$', '<img src=x onerror="window.__hit=1">', '<script>window.__hit=2</script>'],
      reasons: ['$\\includegraphics{http://evil.test/x.png}$ <a href="javascript:alert(1)">x</a>'], evidence: [1], feedback: '<iframe src="http://evil.test"></iframe>',
    };
    const { container } = render(<Written lesson={lesson} subject="a" slug="b" onMarked={() => {}} work={{ attemptsAllowed: 2, marked: ['p0'], parts: [], questions: { p0: { used: 1, best: 0, max: 1, last } } }} />);
    expect(container.querySelector('a[href^="javascript"], img, script, iframe')).toBeNull();
    expect((window as unknown as { __hit?: number }).__hit).toBeUndefined();
    expect(container.textContent).toContain('<img src=x');
  });

  it('takes no more work after two attempts, and then shows the model answer', () => {
    const last = { awarded: 0, max: 1, lines: ['x'], reasons: ['B0'], evidence: [1], feedback: '' };
    render(<Written lesson={lesson} subject="a" slug="b" onMarked={() => {}} work={{ attemptsAllowed: 2, marked: ['p0'], parts: [], questions: { p0: { used: 2, best: 0, max: 1, last } } }} />);
    expect(screen.getByText('You have used both attempts.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Mark my work' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Show the model answer' }));
    expect(screen.getByText('(x + 1)² − 1')).toBeTruthy();
  });
});
