// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const push = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
vi.mock('@/services/myPaperService', () => ({ myPaperService: { getWorkspace: vi.fn(), saveAnswer: vi.fn(), mark: vi.fn() } }));
vi.mock('@/services/uploadService', () => ({ uploadService: { upload: vi.fn() } }));

import WorkspaceView from '../WorkspaceView';
import { myPaperService } from '@/services/myPaperService';
import { uploadService } from '@/services/uploadService';
import { ConflictError, NoCreditError } from '@/services/apiErrors';

const getWs = myPaperService.getWorkspace as unknown as ReturnType<typeof vi.fn>;
const saveAnswer = myPaperService.saveAnswer as unknown as ReturnType<typeof vi.fn>;
const mark = myPaperService.mark as unknown as ReturnType<typeof vi.fn>;
const upload = uploadService.upload as unknown as ReturnType<typeof vi.fn>;

const questions = [
  { id: 'q1', number: '1', partLabel: '', label: '1', text: 'Solve $x^2 = 4$', maxMarks: 3 },
  { id: 'q2', number: '2', partLabel: 'a', label: '2(a)', text: 'Differentiate y = x^3', maxMarks: 2 },
];
const workspace = (over: Record<string, unknown> = {}) => ({
  paper: { id: 'p1', title: 'June P1', files: [{ fileId: 'f1', role: 'QUESTION_PAPER', contentType: 'image/png', filename: 'page1.png' }] },
  questions,
  answers: [],
  fileUrls: { f1: '/api/uploads/f1/content?sig=1' },
  ...over,
});

beforeEach(() => {
  localStorage.setItem('edify.ui', 'off'); // these tests cover the legacy workspace (the ?ui=off escape hatch)
  HTMLCanvasElement.prototype.getContext = (() => null) as never; // jsdom has no canvas; PenCanvas copes
  vi.resetAllMocks();
  push.mockReset();
  getWs.mockResolvedValue(workspace());
});
afterEach(cleanup);

async function ready() {
  render(<WorkspaceView paperId="p1" />);
  await screen.findByRole('navigation', { name: 'Questions' });
}
const mode = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const status = () => screen.getByTestId('save-status').textContent;
const wait = (ms: number) => act(() => new Promise<void>((r) => setTimeout(r, ms)));

describe('WorkspaceView', () => {
  it('renders the question list with marks, the typeset question and unanswered state', async () => {
    await ready();
    const nav = screen.getByRole('navigation', { name: 'Questions' });
    expect(nav.textContent).toContain('2(a)');
    expect(nav.textContent).toContain('3 marks');
    expect(nav.textContent).toContain('0 of 2 answered');
    expect(document.querySelector('.katex')).toBeTruthy(); // $x^2 = 4$ typeset
    expect(screen.getByRole('heading', { name: 'Question 1' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Write' }).getAttribute('aria-pressed')).toBe('true');
  });

  it('shows saved answers: answered tick and typed text restored', async () => {
    getWs.mockResolvedValue(workspace({ answers: [{ questionId: 'q1', mode: 'TYPED', text: 'x = 2', version: 3 }] }));
    await ready();
    expect(screen.getByRole('navigation', { name: 'Questions' }).textContent).toContain('1 of 2 answered');
    expect((screen.getByLabelText(/Your answer/) as HTMLTextAreaElement).value).toBe('x = 2');
  });

  it('autosaves a typed answer after the debounce, with the mode and baseVersion', async () => {
    getWs.mockResolvedValue(workspace({ answers: [{ questionId: 'q1', mode: 'TYPED', text: 'x', version: 3 }] }));
    saveAnswer.mockResolvedValue({ questionId: 'q1', mode: 'TYPED', version: 4 });
    await ready();
    fireEvent.change(screen.getByLabelText(/Your answer/), { target: { value: 'x = 2 or x = -2' } });
    expect(status()).toBe('Unsaved changes');
    expect(saveAnswer).not.toHaveBeenCalled();
    await waitFor(() => expect(saveAnswer).toHaveBeenCalledTimes(1), { timeout: 3000 });
    expect(saveAnswer).toHaveBeenCalledWith('p1', 'q1', { mode: 'TYPED', text: 'x = 2 or x = -2', baseVersion: 3 });
    await waitFor(() => expect(status()).toBe('Saved'));
  });

  it('switching question saves the one being left straight away', async () => {
    saveAnswer.mockResolvedValue({ questionId: 'q1', mode: 'TYPED', version: 1 });
    await ready();
    mode('Type');
    fireEvent.change(screen.getByLabelText(/Your answer/), { target: { value: 'half done' } });
    fireEvent.click(screen.getByRole('button', { name: 'Next question' }));
    await waitFor(() => expect(saveAnswer).toHaveBeenCalledWith('p1', 'q1', { mode: 'TYPED', text: 'half done', baseVersion: 0 }));
    expect(screen.getByRole('heading', { name: 'Question 2(a)' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Write' }).getAttribute('aria-pressed')).toBe('true'); // q2 is its own answer
    mode('Type');
    expect((screen.getByLabelText(/Your answer/) as HTMLTextAreaElement).value).toBe('');
  });

  it('Alt+Arrow moves between questions (WCAG 2.1.4: no single-letter keys by default), arrows only inside the list', async () => {
    await ready();
    await act(async () => {}); // the key listener is added by an effect: let it run first (slow CI)
    fireEvent.keyDown(window, { key: 'j' });
    expect(screen.getByRole('heading', { name: 'Question 1' })).toBeTruthy(); // plain letters do nothing
    fireEvent.keyDown(window, { key: 'ArrowDown', altKey: true });
    expect(screen.getByRole('heading', { name: 'Question 2(a)' })).toBeTruthy();
    fireEvent.keyDown(window, { key: 'ArrowUp', altKey: true });
    expect(screen.getByRole('heading', { name: 'Question 1' })).toBeTruthy();
    mode('Type');
    fireEvent.keyDown(screen.getByLabelText(/Your answer/), { key: 'ArrowDown', altKey: true });
    expect(screen.getByRole('heading', { name: 'Question 1' })).toBeTruthy(); // not while typing
    fireEvent.keyDown(screen.getByRole('button', { name: /^2\(a\)/ }), { key: 'ArrowDown' });
    expect(screen.getByRole('heading', { name: 'Question 2(a)' })).toBeTruthy(); // plain arrows count while the list has focus
  });

  it('j and k work only after the student turns the letter shortcuts on', async () => {
    await ready();
    fireEvent.click(screen.getByLabelText(/Also use the letters j/));
    fireEvent.keyDown(window, { key: 'j' });
    expect(screen.getByRole('heading', { name: 'Question 2(a)' })).toBeTruthy();
    fireEvent.keyDown(window, { key: 'k' });
    expect(screen.getByRole('heading', { name: 'Question 1' })).toBeTruthy();
    mode('Type');
    fireEvent.keyDown(screen.getByLabelText(/Your answer/), { key: 'j' });
    expect(screen.getByRole('heading', { name: 'Question 1' })).toBeTruthy();
    localStorage.removeItem('ws-letter-shortcuts');
  });

  it('photo mode uploads each image as ANSWER_PAGE, shows thumbnails, removes them and saves fileIds', async () => {
    upload.mockResolvedValueOnce({ fileId: 'a1' }).mockResolvedValueOnce({ fileId: 'a2' });
    saveAnswer.mockResolvedValue({ questionId: 'q1', mode: 'PHOTO', version: 1 });
    await ready();
    mode('Photo');
    const input = document.getElementById('photo-input') as HTMLInputElement;
    const f1 = new File(['1'], 'one.jpg', { type: 'image/jpeg' });
    const f2 = new File(['2'], 'two.jpg', { type: 'image/jpeg' });
    await act(async () => {
      fireEvent.change(input, { target: { files: [f1, f2] } });
    });
    await waitFor(() => expect(screen.getByLabelText('Attached photos').children).toHaveLength(2));
    expect(upload).toHaveBeenCalledWith(f1, 'ANSWER_PAGE');
    expect(upload).toHaveBeenCalledWith(f2, 'ANSWER_PAGE');
    fireEvent.click(screen.getByRole('button', { name: 'Remove photo 1' }));
    expect(screen.getByLabelText('Attached photos').children).toHaveLength(1);
    await waitFor(() => expect(saveAnswer).toHaveBeenCalled(), { timeout: 3000 });
    expect(saveAnswer).toHaveBeenLastCalledWith('p1', 'q1', { mode: 'PHOTO', fileIds: ['a2'], baseVersion: 0 });
  });

  it('shows an upload error and keeps going', async () => {
    upload.mockRejectedValue(new Error('"x.jpg" is larger than 15 MB.'));
    await ready();
    mode('Photo');
    await act(async () => {
      fireEvent.change(document.getElementById('photo-input')!, { target: { files: [new File(['1'], 'x.jpg', { type: 'image/jpeg' })] } });
    });
    expect((await screen.findByRole('alert')).textContent).toMatch(/15 MB/);
  });

  it('shows the 409 banner, keeps the local text, and Use mine refetches the version and saves again', async () => {
    getWs.mockResolvedValueOnce(workspace({ answers: [{ questionId: 'q1', mode: 'TYPED', text: 'x', version: 1 }] }));
    saveAnswer.mockRejectedValueOnce(new ConflictError()).mockResolvedValueOnce({ questionId: 'q1', mode: 'TYPED', version: 6 });
    await ready();
    fireEvent.change(screen.getByLabelText(/Your answer/), { target: { value: 'mine' } });
    const banner = await screen.findByText('This answer changed in another tab', {}, { timeout: 3000 });
    expect(banner).toBeTruthy();
    expect((screen.getByLabelText(/Your answer/) as HTMLTextAreaElement).value).toBe('mine');
    getWs.mockResolvedValueOnce(workspace({ answers: [{ questionId: 'q1', mode: 'TYPED', text: 'theirs', version: 5 }] }));
    fireEvent.click(screen.getByRole('button', { name: 'Use mine' }));
    await waitFor(() => expect(saveAnswer).toHaveBeenCalledTimes(2));
    expect(saveAnswer).toHaveBeenLastCalledWith('p1', 'q1', { mode: 'TYPED', text: 'mine', baseVersion: 5 });
    await waitFor(() => expect(screen.queryByText('This answer changed in another tab')).toBeNull());
  });

  it('Use theirs reloads the workspace and shows the other tab\'s text', async () => {
    getWs.mockResolvedValueOnce(workspace({ answers: [{ questionId: 'q1', mode: 'TYPED', text: 'x', version: 1 }] }));
    saveAnswer.mockRejectedValueOnce(new ConflictError());
    await ready();
    fireEvent.change(screen.getByLabelText(/Your answer/), { target: { value: 'mine' } });
    await screen.findByText('This answer changed in another tab', {}, { timeout: 3000 });
    getWs.mockResolvedValue(workspace({ answers: [{ questionId: 'q1', mode: 'TYPED', text: 'theirs', version: 5 }] }));
    fireEvent.click(screen.getByRole('button', { name: 'Use theirs' }));
    await waitFor(() => expect((screen.getByLabelText(/Your answer/) as HTMLTextAreaElement).value).toBe('theirs'));
    expect(saveAnswer).toHaveBeenCalledTimes(1);
  });

  it('toggles to the uploaded paper: images in <img>, PDFs in an iframe with a fallback link', async () => {
    getWs.mockResolvedValue(workspace({
      paper: { id: 'p1', title: 'T', files: [
        { fileId: 'f1', role: 'QUESTION_PAPER', contentType: 'image/png', filename: 'page1.png' },
        { fileId: 'f2', role: 'QUESTION_PAPER', contentType: 'application/pdf', filename: 'paper.pdf' },
      ] },
      fileUrls: { f1: 'https://s3.example/f1?sig=a', f2: 'https://s3.example/f2?sig=b' },
    }));
    await ready();
    fireEvent.click(screen.getByRole('button', { name: 'Uploaded paper' }));
    expect((screen.getByAltText('Uploaded paper: page1.png') as HTMLImageElement).src).toBe('https://s3.example/f1?sig=a');
    expect(screen.getByTitle('Uploaded paper: paper.pdf').getAttribute('src')).toBe('https://s3.example/f2?sig=b');
    expect(screen.getByRole('link', { name: /Open paper.pdf in a new tab/ })).toBeTruthy();
  });

  it('Finish and check flushes saves, then marks with the chosen scheme source and routes to the job', async () => {
    saveAnswer.mockResolvedValue({ questionId: 'q1', mode: 'TYPED', version: 1 });
    mark.mockResolvedValue({ jobId: 'j9' });
    await ready();
    mode('Type');
    fireEvent.change(screen.getByLabelText(/Your answer/), { target: { value: 'x = 2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Finish and check' }));
    const dialog = await screen.findByRole('dialog');
    expect(saveAnswer).toHaveBeenCalledTimes(1);
    expect(dialog.textContent).toContain('1 of 2 questions');
    const uploaded = screen.getByLabelText(/Use the mark scheme I uploaded/) as HTMLInputElement;
    expect(uploaded.disabled).toBe(true); // no scheme files
    fireEvent.click(screen.getByRole('button', { name: /Mark my paper/ }));
    await waitFor(() => expect(push).toHaveBeenCalledWith('/jobs/j9'));
    expect(mark).toHaveBeenCalledWith('p1', 'AI');
  });

  it('enables the uploaded scheme when the paper has scheme files, and defaults to it', async () => {
    getWs.mockResolvedValue(workspace({ paper: { id: 'p1', title: 'T', files: [{ fileId: 'm1', role: 'MARK_SCHEME' }] } }));
    mark.mockResolvedValue({ jobId: 'j1' });
    await ready();
    fireEvent.click(screen.getByRole('button', { name: 'Finish and check' }));
    await screen.findByRole('dialog');
    fireEvent.click(screen.getByRole('button', { name: /Mark my paper/ }));
    await waitFor(() => expect(mark).toHaveBeenCalledWith('p1', 'UPLOADED'));
  });

  it('402 shows a no-credit message with a link to the credits page; 409 shows already marked', async () => {
    await ready();
    fireEvent.click(screen.getByRole('button', { name: 'Finish and check' }));
    await screen.findByRole('dialog');
    mark.mockRejectedValueOnce(new NoCreditError());
    fireEvent.click(screen.getByRole('button', { name: /Mark my paper/ }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/enough credits|no credits left/);
    expect(screen.getByRole('link', { name: 'See your credits' }).getAttribute('href')).toBe('/wallet');
    mark.mockRejectedValueOnce(new ConflictError());
    fireEvent.click(screen.getByRole('button', { name: /Mark my paper/ }));
    await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/already being marked/));
    expect(push).not.toHaveBeenCalled();
  });

  it('does not start marking while an answer is unsaved, and says so', async () => {
    saveAnswer.mockRejectedValue(new Error('offline'));
    await ready();
    mode('Type');
    fireEvent.change(screen.getByLabelText(/Your answer/), { target: { value: 'work' } });
    fireEvent.click(screen.getByRole('button', { name: 'Finish and check' }));
    await waitFor(() => expect(screen.getByText(/Some answers are not saved yet/)).toBeTruthy());
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('button', { name: 'Failed - retry' })).toBeTruthy();
    await wait(0);
  });

  it('shows a friendly error when the workspace cannot load', async () => {
    getWs.mockRejectedValue(new Error('We could not find that.'));
    render(<WorkspaceView paperId="nope" />);
    expect((await screen.findByRole('alert')).textContent).toMatch(/could not find/);
  });
});
