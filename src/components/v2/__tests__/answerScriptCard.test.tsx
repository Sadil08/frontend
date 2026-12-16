// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { answerScriptService } from '@/services/answerScriptService';
import { myPaperService } from '@/services/myPaperService';
import AnswerScriptCard from '../flow/AnswerScriptCard';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), usePathname: () => '/' }));
vi.mock('../flow/UploadDropzone', () => ({
  default: ({ onChange }: { onChange: (p: { fileIds: string[]; uploading: boolean }) => void }) => (
    <button onClick={() => onChange({ fileIds: ['f1', 'f2'], uploading: false })}>add pages</button>
  ),
}));

beforeEach(() => {
  vi.spyOn(myPaperService, 'markPrice').mockResolvedValue({ mode: 'AI_CREDITS', estimateCredits: 6, holdCredits: 14, aiBalance: 30, paperCredits: 0 });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const read = () => screen.getByRole('button', { name: 'Read my script' }) as HTMLButtonElement;

describe('reading an answer script with AI credits', () => {
  it('shows the most it can cost before the button works, and sends that with the order', async () => {
    vi.spyOn(answerScriptService, 'price').mockResolvedValue({ credits: 15, maxCredits: 2.2 });
    const split = vi.spyOn(answerScriptService, 'split').mockResolvedValue({ filled: 1, alreadyAnswered: [], notFound: [], creditsCharged: 1 });
    render(<AnswerScriptCard paperId="p1" />);
    fireEvent.click(screen.getByText('add pages'));
    await screen.findByText(/never more than 2.2\./);
    fireEvent.click(read());
    await waitFor(() => expect(split).toHaveBeenCalledWith('p1', ['f1', 'f2'], 2.2));
  });

  it('says why when the price cannot be read, instead of a dead button', async () => {
    vi.spyOn(answerScriptService, 'price').mockRejectedValue(new Error('offline'));
    render(<AnswerScriptCard paperId="p1" />);
    fireEvent.click(screen.getByText('add pages'));
    await screen.findByText(/could not work out the price/i);
    expect(read().disabled).toBe(true);
  });
});
