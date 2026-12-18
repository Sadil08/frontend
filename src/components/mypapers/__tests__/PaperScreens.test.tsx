// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

vi.mock('@/services/myPaperService', () => ({
  myPaperService: { get: vi.fn(), list: vi.fn(), remove: vi.fn(), readQuestions: vi.fn(), getQuestions: vi.fn(), saveQuestions: vi.fn() },
}));
vi.mock('@/services/jobService', () => ({ jobService: { poll: vi.fn() } }));
vi.mock('@/services/creditService', () => ({ creditService: { getCredits: vi.fn() } }));

import PaperDetailView from '../PaperDetailView';
import MyPapersList from '../MyPapersList';
import CreditBalance from '../CreditBalance';
import { myPaperService } from '@/services/myPaperService';
import { jobService } from '@/services/jobService';
import { creditService } from '@/services/creditService';

const m = <T,>(f: unknown) => f as ReturnType<typeof vi.fn> & T;
afterEach(cleanup);
beforeEach(() => vi.resetAllMocks());

const base = { id: 'p1', title: 'P1 June', subject: 'MATHS', board: 'CAMBRIDGE', createdAt: '2026-01-01T00:00:00Z', questionCount: 0, files: [] };

describe('PaperDetailView', () => {
  it('reads questions, polls the job, then shows the editable table and the Start answering link', async () => {
    m(myPaperService.get).mockResolvedValueOnce({ ...base, status: 'DRAFT' }).mockResolvedValue({ ...base, status: 'READY' });
    m(myPaperService.readQuestions).mockResolvedValue({ jobId: 'j1' });
    m(jobService.poll).mockResolvedValue({ id: 'j1', state: 'DONE' });
    m(myPaperService.getQuestions).mockResolvedValue([{ id: 'q1', number: '1', partLabel: '', text: 'Hello', maxMarks: 3 }]);

    render(<PaperDetailView id="p1" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Read questions' }));
    expect((await screen.findByLabelText('Question text, row 1') as HTMLTextAreaElement).value).toBe('Hello');
    expect(myPaperService.readQuestions).toHaveBeenCalledWith('p1');
    expect(jobService.poll).toHaveBeenCalledWith('j1', expect.anything());
    const link = screen.getByRole('link', { name: 'Start answering' });
    expect(link.getAttribute('href')).toBe('/my-papers/p1/workspace');
  });

  it('shows a failure when the read job fails and lets the student retry', async () => {
    m(myPaperService.get).mockResolvedValue({ ...base, status: 'DRAFT' });
    m(myPaperService.readQuestions).mockResolvedValue({ jobId: 'j1' });
    m(jobService.poll).mockResolvedValue({ id: 'j1', state: 'FAILED' });
    render(<PaperDetailView id="p1" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Read questions' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/could not read/);
    expect(screen.getByRole('button', { name: 'Read questions' })).toBeTruthy();
  });

  it('resumes polling when the paper is already being read', async () => {
    m(myPaperService.get).mockResolvedValue({ ...base, status: 'READING', latestJobId: 'j7' });
    m(jobService.poll).mockReturnValue(new Promise(() => {}));
    render(<PaperDetailView id="p1" />);
    await waitFor(() => expect(jobService.poll).toHaveBeenCalledWith('j7', expect.anything()));
    expect(screen.getByText(/Reading your paper/)).toBeTruthy();
  });

  it('shows an error state for a paper that is not found', async () => {
    m(myPaperService.get).mockRejectedValue(new Error('We could not find that.'));
    render(<PaperDetailView id="nope" />);
    expect((await screen.findByRole('alert')).textContent).toMatch(/could not find/);
  });
});

describe('MyPapersList', () => {
  const rows = [
    { ...base, id: 'a', title: 'Alpha', status: 'READY', questionCount: 5 },
    { ...base, id: 'b', title: 'Beta', status: 'READING' },
  ];
  it('shows an empty state', async () => {
    m(myPaperService.list).mockResolvedValue([]);
    render(<MyPapersList />);
    expect(await screen.findByTestId('empty')).toBeTruthy();
  });
  it('lists papers with status chips as text', async () => {
    m(myPaperService.list).mockResolvedValue(rows);
    render(<MyPapersList />);
    await screen.findByRole('link', { name: 'Alpha' });
    expect(screen.getByText('Ready')).toBeTruthy();
    expect(screen.getByText('Reading questions')).toBeTruthy();
  });
  it('asks for confirmation before deleting, and cancel keeps the paper', async () => {
    m(myPaperService.list).mockResolvedValue(rows);
    render(<MyPapersList />);
    await screen.findByRole('link', { name: 'Alpha' });
    fireEvent.click(screen.getByRole('button', { name: /Delete Alpha/ }));
    expect(screen.getByRole('alertdialog')).toBeTruthy();
    expect(myPaperService.remove).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });
  it('says what happens to the credits before deleting a paper that is being marked', async () => {
    m(myPaperService.list).mockResolvedValue([{ ...base, id: 'w', title: 'Waiting', status: 'MARKING' }]);
    render(<MyPapersList />);
    await screen.findByRole('link', { name: 'Waiting' });
    fireEvent.click(screen.getByRole('button', { name: /Delete Waiting/ }));
    expect(screen.getByRole('alertdialog').textContent).toMatch(/only the work already done is charged.*rest of any held credits comes back/i);
  });
  it('warns that the notebook entries and note questions go with the paper', async () => {
    m(myPaperService.list).mockResolvedValue(rows);
    render(<MyPapersList />);
    await screen.findByRole('link', { name: 'Alpha' });
    fireEvent.click(screen.getByRole('button', { name: /Delete Alpha/ }));
    expect(screen.getByRole('alertdialog').textContent).toMatch(/notebook.*will be removed too/i);
    expect(myPaperService.remove).not.toHaveBeenCalled();
  });
  it('deletes after confirming', async () => {
    m(myPaperService.list).mockResolvedValue(rows);
    m(myPaperService.remove).mockResolvedValue(undefined);
    render(<MyPapersList />);
    await screen.findByRole('link', { name: 'Alpha' });
    fireEvent.click(screen.getByRole('button', { name: /Delete Alpha/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Yes, delete' }));
    await waitFor(() => expect(screen.queryByRole('link', { name: 'Alpha' })).toBeNull());
    expect(myPaperService.remove).toHaveBeenCalledWith('a');
    expect(screen.getByRole('link', { name: 'Beta' })).toBeTruthy();
  });
  it('shows a load error with retry', async () => {
    m(myPaperService.list).mockRejectedValueOnce(new Error('Something went wrong.')).mockResolvedValue([]);
    render(<MyPapersList />);
    expect((await screen.findByRole('alert')).textContent).toMatch(/Something went wrong/);
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByTestId('empty')).toBeTruthy();
  });
});

describe('CreditBalance', () => {
  it('shows the balance', async () => {
    m(creditService.getCredits).mockResolvedValue({ paperCredits: 2, videoCredits: 0 });
    render(<CreditBalance />);
    expect((await screen.findByTestId('credit-balance')).textContent).toContain('2');
  });
  it('shows a clear no-credit state at zero', async () => {
    m(creditService.getCredits).mockResolvedValue({ paperCredits: 0, videoCredits: 0 });
    render(<CreditBalance />);
    expect((await screen.findByTestId('no-credit')).textContent).toMatch(/enough credits|no credits left/);
  });
});

describe('H4 reaching a marking job from the list and the detail page', () => {
  it('lists a primary link to /jobs/{id} for marking and marked papers only', async () => {
    m(myPaperService.list).mockResolvedValue([
      { ...base, id: 'a', title: 'Waiting', status: 'MARKING', latestJobId: 'j1', latestJobState: 'AWAITING_REVIEW' },
      { ...base, id: 'b', title: 'Finished', status: 'MARKED', latestJobId: 'j2', latestJobState: 'DONE' },
      { ...base, id: 'c', title: 'Plain', status: 'READY', latestJobId: 'j3', latestJobState: 'DONE' },
    ]);
    render(<MyPapersList />);
    expect((await screen.findByRole('link', { name: /Check what we read/ })).getAttribute('href')).toBe('/jobs/j1');
    expect(screen.getByRole('link', { name: /See result/ }).getAttribute('href')).toBe('/jobs/j2');
    expect(screen.getAllByRole('link', { name: /See result|Check what we read|Continue/ })).toHaveLength(2);
  });

  it('the detail page of a MARKED paper links to the result', async () => {
    m(myPaperService.get).mockResolvedValue({ ...base, status: 'MARKED', latestJobId: 'j2', latestJobState: 'DONE' });
    render(<PaperDetailView id="p1" />);
    const link = await screen.findByRole('link', { name: 'See result' });
    expect(link.getAttribute('href')).toBe('/jobs/j2');
  });
});
