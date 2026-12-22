// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';

const push = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push, replace: vi.fn() }), usePathname: () => '/' }));
vi.mock('@/services/jobService', () => ({ jobService: { getReview: vi.fn(), submitReview: vi.fn() } }));
vi.mock('@/services/creditService', () => ({ creditService: { getCredits: vi.fn() } }));
vi.mock('@/services/myPaperService', () => ({ myPaperService: { mark: vi.fn(), markPrice: vi.fn() } }));
const login = vi.fn();
vi.mock('@/context/AuthContext', () => ({ useAuth: () => ({ login, user: null, loading: false }) }));
vi.mock('@/services/authService', () => ({ getGoogleConfig: vi.fn(), googleLogin: vi.fn() }));
vi.mock('antd', () => ({ message: { success: vi.fn(), error: vi.fn() } }));

import { classifyConflict } from '@/services/apiErrors';
import ReviewV2 from '../flow/ReviewV2';
import MarkPanelV2 from '../flow/MarkPanelV2';
import ProgressV2 from '../flow/ProgressV2';
import GoogleSignInButton from '@/components/GoogleSignInButton';
import { jobService } from '@/services/jobService';
import { creditService } from '@/services/creditService';
import { myPaperService } from '@/services/myPaperService';
import { getGoogleConfig, googleLogin } from '@/services/authService';

const fn = (f: unknown) => f as ReturnType<typeof vi.fn>;
beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

const review = {
  items: [
    { questionId: 'q1', label: '1', imageUrl: null, transcript: 'y = 2x', doubts: [] },
    { questionId: 'q2', label: '2(a)', imageUrl: '/api/uploads/f/content', transcript: 'area = x3 + 1', doubts: [{ id: 'd1', text: 'x3', prompt: 'Is this x² or x³?', options: ['x²', 'x³'] }] },
  ],
};

describe('ReviewV2', () => {
  it('lists the reading with a doubt first, with a word chip and a wavy-underlined doubt', async () => {
    fn(jobService.getReview).mockResolvedValue(review);
    render(<ReviewV2 jobId="j1" onSubmitted={vi.fn()} />);
    const cards = await screen.findAllByTestId('review-item');
    expect(within(cards[0]).getByText('Question 2(a)')).toBeTruthy();
    expect(within(cards[0]).getByText(/Needs review: 1 doubt/)).toBeTruthy();
    expect(within(cards[1]).getByText('Clear')).toBeTruthy();
    expect(cards[0].querySelector('.fl-doubt')?.textContent).toContain('x3');
    expect(screen.getByTestId('doubts-left').textContent).toBe('1 doubt left');
  });

  it('says by when to confirm, and what is lost if not', async () => {
    fn(jobService.getReview).mockResolvedValue({ ...review, deadline: '2026-12-23T12:00:00Z', ifNotConfirmed: 'PAPER_CREDIT', aiCredits: 0 });
    render(<ReviewV2 jobId="j1" onSubmitted={vi.fn()} />);
    expect((await screen.findByTestId('review-deadline')).textContent).toBe(
      'We have read your answers. Check them and send them to get your marks. If you do not, your free paper stays used.',
    );
    expect(screen.getByText('Confirm by 23 December')).toBeTruthy();
  });

  it('names the AI credits the reading cost', async () => {
    fn(jobService.getReview).mockResolvedValue({ ...review, deadline: '2026-12-23T12:00:00Z', ifNotConfirmed: 'AI_CREDITS', aiCredits: 2.4 });
    render(<ReviewV2 jobId="j1" onSubmitted={vi.fn()} />);
    expect((await screen.findByTestId('review-deadline')).textContent).toContain('you pay 2.4 credits for reading them');
  });

  it('shows a typed answer once, ready to edit, without an empty picture box', async () => {
    fn(jobService.getReview).mockResolvedValue(review);
    render(<ReviewV2 jobId="j1" onSubmitted={vi.fn()} />);
    const [photographed, typed] = await screen.findAllByTestId('review-item');
    expect(within(typed).queryByText(/no image/)).toBeNull();
    expect(within(typed).queryByTestId('reading-preview')).toBeNull();
    expect((within(typed).getByLabelText('Your typed answer') as HTMLTextAreaElement).value).toBe('y = 2x');
    expect(within(photographed).getByTestId('reading-preview')).toBeTruthy();
  });

  it('resolving a doubt updates the transcript, the counter and the button, then submits what was confirmed', async () => {
    fn(jobService.getReview).mockResolvedValue(review);
    fn(jobService.submitReview).mockResolvedValue(undefined);
    const done = vi.fn();
    render(<ReviewV2 jobId="j1" onSubmitted={done} />);
    await screen.findAllByTestId('review-item');
    expect(screen.getByRole('button', { name: 'Mark what I confirmed' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'x²' }));
    expect(screen.getByTestId('doubts-left').textContent).toBe('No doubts left');
    expect((document.querySelector('#tr-q2') as HTMLTextAreaElement).value).toBe('area = x² + 1');
    fireEvent.click(screen.getByRole('button', { name: 'Looks right, mark it' }));
    await waitFor(() => expect(done).toHaveBeenCalled());
    expect(fn(jobService.submitReview).mock.calls[0][1]).toEqual([
      { questionId: 'q1', transcript: 'y = 2x', resolvedDoubtIds: [] },
      { questionId: 'q2', transcript: 'area = x² + 1', resolvedDoubtIds: ['d1'] },
    ]);
  });
});

describe('MarkPanelV2', () => {
  beforeEach(() => {
    fn(myPaperService.markPrice).mockResolvedValue({ mode: 'FREE_PAPER', estimateCredits: 0, holdCredits: 0, aiBalance: 0, paperCredits: 1 });
  });

  it('after the free paper it shows the price in credits, and is off when the balance cannot cover it', async () => {
    fn(creditService.getCredits).mockResolvedValue({ paperCredits: 0, videoCredits: 0 });
    fn(myPaperService.markPrice).mockResolvedValue({ mode: 'AI_CREDITS', estimateCredits: 6, holdCredits: 14, aiBalance: 3, paperCredits: 0 });
    render(<MarkPanelV2 paperId="p1" hasSchemeFiles={false} />);
    await screen.findByText(/costs 6 credits, and never more than 14/);
    expect((screen.getByRole('button', { name: 'Mark my paper' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('sends the maximum it showed, and says so when the price moved', async () => {
    fn(creditService.getCredits).mockResolvedValue({ paperCredits: 0, videoCredits: 0 });
    fn(myPaperService.markPrice).mockResolvedValue({ mode: 'AI_CREDITS', estimateCredits: 6, holdCredits: 14, aiBalance: 30, paperCredits: 0 });
    fn(myPaperService.mark).mockRejectedValue(classifyConflict('The price has changed: it could now be up to 18 AI credits. Nothing was charged. Check it and try again.'));
    render(<MarkPanelV2 paperId="p1" hasSchemeFiles={false} />);
    await screen.findByText(/never more than 14:/);
    fireEvent.click(screen.getByRole('button', { name: 'Mark my paper' }));
    await screen.findByText(/could now be up to 18 AI credits/);
    expect(myPaperService.mark).toHaveBeenCalledWith('p1', 'AI', 14);
    expect(fn(myPaperService.markPrice).mock.calls.length).toBeGreaterThan(1); // the new price is fetched
  });

  it('shows the cost and balance before the button, and starts marking only on confirm', async () => {
    fn(creditService.getCredits).mockResolvedValue({ paperCredits: 3, videoCredits: 0 });
    fn(myPaperService.mark).mockResolvedValue({ jobId: 'j7' });
    render(<MarkPanelV2 paperId="p1" hasSchemeFiles={false} />);
    await screen.findByText(/This is your free paper/);
    expect(screen.getByText('AI-written scheme')).toBeTruthy();
    expect(myPaperService.mark).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Mark my paper (free)' }));
    await waitFor(() => expect(push).toHaveBeenCalledWith('/jobs/j7'));
    expect(myPaperService.mark).toHaveBeenCalledWith('p1', 'AI');
  });

  it('with no free paper and no credits the button is off and the reason is in words', async () => {
    fn(creditService.getCredits).mockResolvedValue({ paperCredits: 0, videoCredits: 0 });
    fn(myPaperService.markPrice).mockResolvedValue({ mode: 'AI_CREDITS', estimateCredits: 60, holdCredits: 90, aiBalance: 0, paperCredits: 0 });
    render(<MarkPanelV2 paperId="p1" hasSchemeFiles />);
    await screen.findByText(/That is not enough yet/);
    expect((screen.getByRole('button', { name: 'Mark my paper' }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByRole('link', { name: 'Get credits' }).getAttribute('href')).toBe('/wallet');
    expect(screen.getByText('Official scheme (uploaded)')).toBeTruthy();
  });
});

describe('ProgressV2', () => {
  const job = { id: 'j', kind: 'MARKING' as const, state: 'RUNNING' as const, step: 'MARK', stepIndex: 4, paperId: 'p', createdAt: '', updatedAt: new Date().toISOString() };
  it('is a stepper with a status word per step and a leave-and-return message, not a spinner', () => {
    render(<ProgressV2 job={job} />);
    const steps = document.querySelectorAll('[data-step]');
    expect(steps).toHaveLength(6);
    expect(steps[3].textContent).toContain('(In progress)');
    expect(steps[0].textContent).toContain('(Done)');
    expect(steps[3].getAttribute('aria-current')).toBe('step');
    expect(screen.getByTestId('live-status').textContent).toBe('Step 4 of 6: Marking your answers.');
    expect(screen.getByText(/leave this page and come back/)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'My uploads' }).getAttribute('href')).toBe('/my-papers');
  });
  it('a failed job says the credit came back and offers another go', () => {
    render(<ProgressV2 job={{ ...job, state: 'FAILED' }} />);
    expect(screen.getByRole('alert').textContent).toMatch(/Nothing was charged/);
    expect(screen.getByRole('link', { name: 'Try marking again' }).getAttribute('href')).toBe('/my-papers/p?step=mark');
  });
});

describe('Google sign-in button on the v2 form', () => {
  it('takes the client id from /api/auth/google/config, renders Google\'s button, and signs in through our API', async () => {
    fn(getGoogleConfig).mockResolvedValue({ enabled: true, clientId: 'client-123' });
    fn(googleLogin).mockResolvedValue({ token: 'tok' });
    login.mockResolvedValue({ role: 'STUDENT' });
    let cb: (r: { credential?: string }) => void = () => {};
    const initialize = vi.fn((cfg: { client_id: string; callback: typeof cb }) => { cb = cfg.callback; });
    const renderButton = vi.fn();
    (window as unknown as { google: unknown }).google = { accounts: { id: { initialize, renderButton } } };
    const onError = vi.fn();
    render(<GoogleSignInButton variant="v2" redirectFor={(r) => (r === 'STUDENT' ? '/start' : '/x')} onError={onError} />);
    await waitFor(() => expect(renderButton).toHaveBeenCalled());
    expect(initialize.mock.calls[0][0].client_id).toBe('client-123');
    cb({ credential: 'google-id-token' });
    await waitFor(() => expect(push).toHaveBeenCalledWith('/start'));
    expect(googleLogin).toHaveBeenCalledWith('google-id-token');
    expect(onError).not.toHaveBeenCalled();
  });

  it('shows nothing when the server has Google switched off (the email form still works)', async () => {
    fn(getGoogleConfig).mockResolvedValue({ enabled: false, clientId: '' });
    const { container } = render(<GoogleSignInButton variant="v2" />);
    await waitFor(() => expect(getGoogleConfig).toHaveBeenCalled());
    expect((container.firstChild as HTMLElement).className).toContain('hidden');
  });

  it('reports a failed sign-in inline instead of a toast', async () => {
    fn(getGoogleConfig).mockResolvedValue({ enabled: true, clientId: 'c' });
    fn(googleLogin).mockRejectedValue(new Error('no'));
    let cb: (r: { credential?: string }) => void = () => {};
    (window as unknown as { google: unknown }).google = { accounts: { id: { initialize: (c: { callback: typeof cb }) => { cb = c.callback; }, renderButton: vi.fn() } } };
    const onError = vi.fn();
    render(<GoogleSignInButton variant="v2" onError={onError} />);
    await waitFor(() => expect(window.google).toBeTruthy());
    await waitFor(() => expect(getGoogleConfig).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 20));
    cb({ credential: 'x' });
    await waitFor(() => expect(onError).toHaveBeenCalledWith(expect.stringMatching(/did not work/)));
  });

  it('keeps the raw box behind a Fix it button and inserts maths keys into it', async () => {
    fn(jobService.getReview).mockResolvedValue(review);
    render(<ReviewV2 jobId="j1" onSubmitted={vi.fn()} />);
    await screen.findAllByTestId('review-item');
    const box = document.querySelector('#tr-q2') as HTMLTextAreaElement;
    expect(box.closest('[hidden]')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Something wrong? Fix it' }));
    expect(box.closest('[hidden]')).toBeNull();
    fireEvent.click(screen.getAllByRole('button', { name: 'Square root' })[0]);
    expect(box.value).toContain('$\\sqrt{}$');
  });
});
