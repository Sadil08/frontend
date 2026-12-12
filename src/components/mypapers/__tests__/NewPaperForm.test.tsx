// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const push = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
vi.mock('@/services/myPaperService', () => ({ myPaperService: { create: vi.fn() } }));

import NewPaperForm from '../NewPaperForm';
import { myPaperService } from '@/services/myPaperService';

afterEach(cleanup);
beforeEach(() => vi.clearAllMocks());
const file = (n: string) => new File(['x'], n, { type: 'application/pdf' });
const upload = vi.fn(async (f: File, kind: string) => ({ fileId: `${kind}-${f.name}`, kind, contentType: f.type, bytes: 1, status: 'READY' }));

describe('NewPaperForm (upload flow)', () => {
  it('cannot be submitted until a title and an uploaded question paper exist', async () => {
    render(<NewPaperForm upload={upload as never} />);
    const submit = screen.getByRole('button', { name: 'Create paper' }) as HTMLButtonElement;
    expect(submit.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText(/Paper title/), { target: { value: 'P1 June' } });
    expect(submit.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText(/Question paper/), { target: { files: [file('q.pdf')] } });
    await waitFor(() => expect(submit.disabled).toBe(false));
  });

  it('creates the paper with uploaded ids, board and optional scheme, then opens it', async () => {
    (myPaperService.create as ReturnType<typeof vi.fn>).mockResolvedValue({ id: 'p9', status: 'DRAFT' });
    render(<NewPaperForm upload={upload as never} />);
    fireEvent.change(screen.getByLabelText(/Paper title/), { target: { value: '  P1 June  ' } });
    fireEvent.change(screen.getByLabelText('Exam board'), { target: { value: 'EDEXCEL' } });
    fireEvent.change(screen.getByLabelText(/Question paper/), { target: { files: [file('q1.pdf'), file('q2.pdf')] } });
    fireEvent.change(screen.getByLabelText(/Mark scheme/), { target: { files: [file('ms.pdf')] } });
    const submit = screen.getByRole('button', { name: 'Create paper' }) as HTMLButtonElement;
    await waitFor(() => expect(submit.disabled).toBe(false));
    fireEvent.click(submit);
    await waitFor(() => expect(push).toHaveBeenCalledWith('/my-papers/p9'));
    expect(myPaperService.create).toHaveBeenCalledWith({
      title: 'P1 June', subject: 'MATHS', board: 'EDEXCEL',
      questionPaperFileIds: ['QUESTION_PAPER-q1.pdf', 'QUESTION_PAPER-q2.pdf'],
      markSchemeFileIds: ['MARK_SCHEME-ms.pdf'],
    });
  });

  it('shows the error and stays on the page when creating fails', async () => {
    (myPaperService.create as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('Some details were not accepted.'));
    render(<NewPaperForm upload={upload as never} />);
    fireEvent.change(screen.getByLabelText(/Paper title/), { target: { value: 'T' } });
    fireEvent.change(screen.getByLabelText(/Question paper/), { target: { files: [file('q.pdf')] } });
    const submit = screen.getByRole('button', { name: 'Create paper' }) as HTMLButtonElement;
    await waitFor(() => expect(submit.disabled).toBe(false));
    fireEvent.click(submit);
    expect((await screen.findByRole('alert')).textContent).toMatch(/not accepted/);
    expect(push).not.toHaveBeenCalled();
  });
});
