// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const push = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
vi.mock('@/services/myPaperService', () => ({ myPaperService: { get: vi.fn(), getQuestions: vi.fn(), mark: vi.fn() } }));
vi.mock('@/services/jobService', () => ({ jobService: { poll: vi.fn() } }));
import PaperDetailView from '../PaperDetailView';
import { myPaperService } from '@/services/myPaperService';
import { NoCreditError } from '@/services/apiErrors';
import { CREDITS_CHANGED } from '@/components/credits/events';

const m = myPaperService as unknown as Record<string, ReturnType<typeof vi.fn>>;
const paper = (files: unknown[]) => ({ id: 'p1', title: 'T', subject: 'MATHS', board: 'CAMBRIDGE', status: 'READY', createdAt: '', questionCount: 1, files });
beforeEach(() => { vi.resetAllMocks(); m.getQuestions.mockResolvedValue([]); });
afterEach(cleanup);

describe('/my-papers/[id]?step=mark', () => {
  it('shows the scheme choice (uploaded preselected), marks, notifies the credit chip and routes to the job', async () => {
    m.get.mockResolvedValue(paper([{ fileId: 'f2', role: 'MARK_SCHEME' }]));
    m.mark.mockResolvedValue({ jobId: 'j5' });
    const changed = vi.fn();
    window.addEventListener(CREDITS_CHANGED, changed);
    render(<PaperDetailView id="p1" step="mark" />);
    const uploaded = (await screen.findByLabelText(/Use the mark scheme I uploaded/)) as HTMLInputElement;
    expect(uploaded.checked).toBe(true);
    fireEvent.click(screen.getByLabelText('Let AI write the mark scheme'));
    fireEvent.click(screen.getByRole('button', { name: /Mark my paper/ }));
    await waitFor(() => expect(push).toHaveBeenCalledWith('/jobs/j5'));
    expect(m.mark).toHaveBeenCalledWith('p1', 'AI');
    expect(changed).toHaveBeenCalled();
    window.removeEventListener(CREDITS_CHANGED, changed);
  });

  it('disables the uploaded choice when there is no scheme, and shows the 402 message', async () => {
    m.get.mockResolvedValue(paper([]));
    m.mark.mockRejectedValue(new NoCreditError());
    render(<PaperDetailView id="p1" step="mark" />);
    expect(((await screen.findByLabelText(/Use the mark scheme I uploaded/)) as HTMLInputElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: /Mark my paper/ }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/enough credits|no credits left/);
  });

  it('is not shown without step=mark', async () => {
    m.get.mockResolvedValue(paper([]));
    render(<PaperDetailView id="p1" />);
    await screen.findByText('T');
    expect(screen.queryByRole('button', { name: /Mark my paper/ })).toBeNull();
  });
});
