// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const push = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
vi.mock('@/services/myPaperService', () => ({
  myPaperService: { getWorkspace: vi.fn(), saveAnswer: vi.fn(), saveAnswerKeepalive: vi.fn(), mark: vi.fn() },
}));
vi.mock('@/services/uploadService', () => ({ uploadService: { upload: vi.fn(), getUrl: vi.fn() } }));

import WorkspaceView from '../WorkspaceView';
import { myPaperService } from '@/services/myPaperService';
import { uploadService } from '@/services/uploadService';
import { ConflictError, PaperLockedError, SessionExpiredError, ValidationError } from '@/services/apiErrors';
import { serialise } from '../strokes';

const getWs = myPaperService.getWorkspace as unknown as ReturnType<typeof vi.fn>;
const saveAnswer = myPaperService.saveAnswer as unknown as ReturnType<typeof vi.fn>;
const keepalive = myPaperService.saveAnswerKeepalive as unknown as ReturnType<typeof vi.fn>;
const upload = uploadService.upload as unknown as ReturnType<typeof vi.fn>;
const getUrl = uploadService.getUrl as unknown as ReturnType<typeof vi.fn>;

const questions = [
  { id: 'q1', number: '1', partLabel: '', label: '1', text: 'Solve', maxMarks: 3 },
  { id: 'q2', number: '2', partLabel: 'a', label: '2(a)', text: 'Differentiate', maxMarks: 2 },
  { id: 'q3', number: '3', partLabel: '', label: '3', text: 'Prove', maxMarks: 2 },
];
const ws = (over: Record<string, unknown> = {}, paper: Record<string, unknown> = {}) => ({
  paper: { id: 'p1', title: 'June P1', status: 'READY', files: [{ fileId: 'f1', role: 'QUESTION_PAPER', contentType: 'image/png', filename: 'page1.png' }], ...paper },
  questions,
  answers: [],
  fileUrls: { f1: '/api/uploads/f1/content?sig=1' },
  ...over,
});

const ctx = new Proxy({}, { get: () => () => undefined, set: () => true });
beforeEach(() => {
  localStorage.setItem('edify.ui', 'off'); // these tests cover the legacy workspace (the ?ui=off escape hatch)
  HTMLCanvasElement.prototype.getContext = (() => ctx) as never;
  HTMLCanvasElement.prototype.toBlob = function (cb: BlobCallback) {
    cb(new Blob(['png'], { type: 'image/png' }));
  };
  vi.resetAllMocks();
  getWs.mockResolvedValue(ws());
  (URL as unknown as { createObjectURL: unknown }).createObjectURL = vi.fn(() => 'blob:x');
  (URL as unknown as { revokeObjectURL: unknown }).revokeObjectURL = vi.fn();
});
afterEach(cleanup);

async function ready() {
  render(<WorkspaceView paperId="p1" />);
  await screen.findByRole('navigation', { name: 'Questions' });
}
const mode = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const jpg = (n: string) => new File([n], `${n}.jpg`, { type: 'image/jpeg' });

describe('H5 photo uploads cannot mix answers when the student switches question', () => {
  it('a photo that finishes uploading after switching lands on the question it was picked for', async () => {
    let finishA!: (v: { fileId: string }) => void;
    upload.mockImplementationOnce(() => new Promise((r) => (finishA = r)));
    saveAnswer.mockResolvedValue({ questionId: 'q1', mode: 'PHOTO', version: 1 });
    await ready();
    mode('Photo');
    fireEvent.change(document.getElementById('photo-input')!, { target: { files: [jpg('a')] } });
    fireEvent.click(screen.getByRole('button', { name: 'Next question' })); // q2, still uploading q1's photo
    mode('Photo');
    expect(screen.getByLabelText('Attached photos').children).toHaveLength(0);
    await act(async () => finishA({ fileId: 'A' }));
    expect(screen.getByLabelText('Attached photos').children).toHaveLength(0); // q2 stays empty
    fireEvent.click(screen.getByRole('button', { name: 'Previous' }));
    await waitFor(() => expect(screen.getByLabelText('Attached photos').children).toHaveLength(1));
    await waitFor(() => expect(saveAnswer).toHaveBeenCalledWith('p1', 'q1', { mode: 'PHOTO', fileIds: ['A'], baseVersion: 0 }));
    expect(saveAnswer.mock.calls.some((c) => c[1] === 'q2' && (c[2].fileIds ?? []).includes('A'))).toBe(false);
  });

  it('uploading on one question while the other already has photos keeps both lists intact', async () => {
    upload.mockResolvedValueOnce({ fileId: 'A' }).mockResolvedValueOnce({ fileId: 'B' });
    saveAnswer.mockResolvedValue({ questionId: 'q1', mode: 'PHOTO', version: 1 });
    await ready();
    mode('Photo');
    await act(async () => {
      fireEvent.change(document.getElementById('photo-input')!, { target: { files: [jpg('a')] } });
    });
    fireEvent.click(screen.getByRole('button', { name: 'Next question' }));
    mode('Photo');
    await act(async () => {
      fireEvent.change(document.getElementById('photo-input')!, { target: { files: [jpg('b')] } });
    });
    await waitFor(() => expect(screen.getByLabelText('Attached photos').children).toHaveLength(1));
    fireEvent.click(screen.getByRole('button', { name: 'Previous' }));
    expect(screen.getByLabelText('Attached photos').children).toHaveLength(1);
    await waitFor(() => expect(saveAnswer).toHaveBeenCalledWith('p1', 'q2', expect.objectContaining({ fileIds: ['B'] })));
  });
});

describe('H6 ink saves strokesJson only; the PNG is uploaded once on switch / finish', () => {
  const inkJson = serialise([{ id: 's1', width: 3, points: [{ x: 1, y: 1, p: 0.5, t: 1 }, { x: 20, y: 30, p: 0.5, t: 2 }] }], 640, 360);
  const withInk = () => getWs.mockResolvedValue(ws({ answers: [{ questionId: 'q1', mode: 'STYLUS', strokesJson: inkJson, fileIds: ['png1'], version: 2 }] }));

  it('leaving a question with unchanged ink reuses the PNG that is already saved (no upload)', async () => {
    withInk();
    saveAnswer.mockResolvedValue({ questionId: 'q1', mode: 'STYLUS', version: 3 });
    await ready();
    fireEvent.click(screen.getByRole('button', { name: 'Next question' }));
    await act(async () => undefined);
    expect(upload).not.toHaveBeenCalled();
  });

  it('a stale PNG is replaced exactly once when the student moves on, and the draft carries the new file id', async () => {
    getWs.mockResolvedValue(ws({ answers: [{ questionId: 'q1', mode: 'STYLUS', strokesJson: '', fileIds: [], version: 0 }] }));
    upload.mockResolvedValue({ fileId: 'png9' });
    saveAnswer.mockResolvedValue({ questionId: 'q1', mode: 'STYLUS', version: 1 });
    await ready();
    const c = screen.getByTestId('pen-canvas');
    const ev = (t: string, x: number, y: number) => ({ pointerType: t, pointerId: 1, clientX: x, clientY: y, pressure: 0.5, button: 0, buttons: 1 });
    fireEvent.pointerDown(c, ev('mouse', 5, 5));
    fireEvent.pointerMove(c, ev('mouse', 40, 60));
    fireEvent.pointerMove(c, ev('mouse', 90, 20));
    fireEvent.pointerUp(c, ev('mouse', 90, 20));
    expect(upload).not.toHaveBeenCalled(); // not on the debounce
    fireEvent.click(screen.getByRole('button', { name: 'Next question' }));
    await waitFor(() => expect(upload).toHaveBeenCalledTimes(1));
    expect(upload.mock.calls[0][1]).toBe('ANSWER_PAGE');
    await waitFor(() => expect(saveAnswer).toHaveBeenCalledWith('p1', 'q1', expect.objectContaining({ mode: 'STYLUS', fileIds: ['png9'], strokesJson: expect.stringContaining('"v":1') })));
  });

  it('the debounced ink save sends the previous PNG id and never uploads', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      withInk();
      saveAnswer.mockResolvedValue({ questionId: 'q1', mode: 'STYLUS', version: 3 });
      render(<WorkspaceView paperId="p1" />);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(10);
      });
      const c = screen.getByTestId('pen-canvas');
      const ev = (x: number, y: number) => ({ pointerType: 'mouse', pointerId: 1, clientX: x, clientY: y, pressure: 0.5, button: 0, buttons: 1 });
      fireEvent.pointerDown(c, ev(5, 5));
      fireEvent.pointerMove(c, ev(60, 90));
      fireEvent.pointerUp(c, ev(60, 90));
      await act(async () => {
        await vi.advanceTimersByTimeAsync(700);
      });
      expect(saveAnswer).toHaveBeenCalledTimes(1);
      expect(saveAnswer.mock.calls[0][2]).toMatchObject({ mode: 'STYLUS', fileIds: ['png1'] });
      expect(upload).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('M6 pagehide sends a keepalive save of what is still unsaved', () => {
  it('uses the light draft (text) and does not wait for an async flush', async () => {
    keepalive.mockReturnValue(true);
    saveAnswer.mockReturnValue(new Promise(() => undefined));
    getWs.mockResolvedValue(ws({ answers: [{ questionId: 'q1', mode: 'TYPED', text: 'x', version: 4 }] }));
    await ready();
    fireEvent.change(screen.getByLabelText(/Your answer/), { target: { value: 'half done' } });
    window.dispatchEvent(new Event('pagehide'));
    expect(keepalive).toHaveBeenCalledWith('p1', 'q1', { mode: 'TYPED', text: 'half done', baseVersion: 4 });
  });
});

describe('M7 a paper that is being marked is read-only', () => {
  it('shows a link to the marking page instead of the editor', async () => {
    getWs.mockResolvedValue(ws({}, { status: 'MARKING', latestJobId: 'j7' }));
    render(<WorkspaceView paperId="p1" />);
    expect((await screen.findByRole('alert')).textContent).toMatch(/already been sent for marking/);
    expect(screen.getByRole('link', { name: 'Go to the marking page' }).getAttribute('href')).toBe('/jobs/j7');
    expect(screen.queryByRole('navigation', { name: 'Questions' })).toBeNull();
  });
  it('a 409 "no longer be changed" on save switches to that view and is not an edit conflict', async () => {
    getWs.mockResolvedValue(ws({ answers: [{ questionId: 'q1', mode: 'TYPED', text: 'x', version: 1 }] }, {}));
    saveAnswer.mockRejectedValue(new PaperLockedError());
    await ready();
    fireEvent.change(screen.getByLabelText(/Your answer/), { target: { value: 'late' } });
    expect((await screen.findByRole('alert', {}, { timeout: 3000 })).textContent).toMatch(/already been sent for marking/);
    expect(screen.queryByText('This answer changed in another tab')).toBeNull();
  });
});

describe('M8 two conflicts at once', () => {
  it('shows the question, resolves them one at a time and finishes with status not stuck', async () => {
    getWs.mockResolvedValue(ws({ answers: [
      { questionId: 'q1', mode: 'TYPED', text: 'a', version: 1 },
      { questionId: 'q2', mode: 'TYPED', text: 'b', version: 1 },
    ] }));
    saveAnswer.mockRejectedValueOnce(new ConflictError()).mockRejectedValueOnce(new ConflictError());
    await ready();
    fireEvent.change(screen.getByLabelText(/Your answer/), { target: { value: 'mine1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Next question' }));
    fireEvent.change(screen.getByLabelText(/Your answer/), { target: { value: 'mine2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Previous' }));
    await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/2 answers need a choice/), { timeout: 3000 });
    saveAnswer.mockResolvedValue({ questionId: 'q1', mode: 'TYPED', version: 9 });
    getWs.mockResolvedValue(ws({ answers: [{ questionId: 'q1', mode: 'TYPED', text: 'a', version: 5 }, { questionId: 'q2', mode: 'TYPED', text: 'b', version: 6 }] }));
    fireEvent.click(screen.getByRole('button', { name: 'Use mine' }));
    await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/Question 2\(a\)/));
    expect(screen.getByRole('alert').textContent).not.toMatch(/2 answers need a choice/);
  });

  it('"Use theirs" replaces only the conflicted question and keeps other unsaved text', async () => {
    getWs.mockResolvedValueOnce(ws({ answers: [
      { questionId: 'q1', mode: 'TYPED', text: 'a', version: 1 },
      { questionId: 'q2', mode: 'TYPED', text: 'b', version: 1 },
    ] }));
    saveAnswer.mockRejectedValueOnce(new ConflictError()).mockReturnValue(new Promise(() => undefined));
    await ready();
    fireEvent.change(screen.getByLabelText(/Your answer/), { target: { value: 'mine1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Next question' }));
    fireEvent.change(screen.getByLabelText(/Your answer/), { target: { value: 'draft2' } });
    await screen.findByText('This answer changed in another tab', {}, { timeout: 3000 });
    getWs.mockResolvedValue(ws({ answers: [{ questionId: 'q1', mode: 'TYPED', text: 'theirs1', version: 5 }, { questionId: 'q2', mode: 'TYPED', text: 'server2', version: 6 }] }));
    fireEvent.click(screen.getByRole('button', { name: 'Use theirs' }));
    await waitFor(() => expect((screen.getByLabelText(/Your answer/) as HTMLTextAreaElement).value).toBe('draft2'));
    fireEvent.click(screen.getByRole('button', { name: 'Previous' }));
    expect((screen.getByLabelText(/Your answer/) as HTMLTextAreaElement).value).toBe('theirs1');
  });
});

describe('M5/M13 save failures say why and keep the work', () => {
  it('a rejected (too large) answer explains itself and is not retried', async () => {
    getWs.mockResolvedValue(ws({ answers: [{ questionId: 'q1', mode: 'TYPED', text: 'x', version: 1 }] }));
    saveAnswer.mockRejectedValue(new ValidationError());
    await ready();
    fireEvent.change(screen.getByLabelText(/Your answer/), { target: { value: 'y' } });
    await waitFor(() => expect(screen.getByTestId('save-status').textContent).toMatch(/did not accept this answer/), { timeout: 3000 });
    await act(() => new Promise((r) => setTimeout(r, 2500)));
    expect(saveAnswer).toHaveBeenCalledTimes(1);
  });
  it('a 401 keeps the page and the text, offers sign-in in a new tab, and retries when a token appears', async () => {
    getWs.mockResolvedValue(ws({ answers: [{ questionId: 'q1', mode: 'TYPED', text: 'x', version: 1 }] }));
    saveAnswer.mockRejectedValueOnce(new SessionExpiredError()).mockResolvedValue({ questionId: 'q1', mode: 'TYPED', version: 2 });
    await ready();
    fireEvent.change(screen.getByLabelText(/Your answer/), { target: { value: 'my work' } });
    const link = await screen.findByRole('link', { name: /Sign in/ }, { timeout: 3000 });
    expect(link.getAttribute('target')).toBe('_blank');
    expect((screen.getByLabelText(/Your answer/) as HTMLTextAreaElement).value).toBe('my work');
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: 'edify-session', newValue: 'fresh' }));
    });
    await waitFor(() => expect(saveAnswer).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.queryByRole('link', { name: /Sign in/ })).toBeNull());
  });
});

describe('H3 expired signed URLs are renewed', () => {
  it('an uploaded-paper image that fails to load gets a fresh URL through uploadService.getUrl', async () => {
    const dateNow = vi.spyOn(Date, 'now');
    dateNow.mockReturnValue(1_000_000);
    getUrl.mockResolvedValue({ url: 'https://s3.example/new?sig=2', expiresInSeconds: 300 });
    await ready();
    fireEvent.click(screen.getByRole('button', { name: 'Uploaded paper' }));
    dateNow.mockReturnValue(1_000_000 + 10 * 60 * 1000); // ten minutes later
    fireEvent.error(screen.getByAltText('Uploaded paper: page1.png'));
    await waitFor(() => expect(getUrl).toHaveBeenCalledWith('f1'));
    await waitFor(() => expect((screen.getByAltText('Uploaded paper: page1.png') as HTMLImageElement).src).toBe('https://s3.example/new?sig=2'));
    dateNow.mockRestore();
  });
  it('opening the uploaded-paper tab renews links older than 4 minutes', async () => {
    const dateNow = vi.spyOn(Date, 'now');
    dateNow.mockReturnValue(5_000_000);
    getUrl.mockResolvedValue({ url: 'https://s3.example/fresh', expiresInSeconds: 300 });
    await ready();
    dateNow.mockReturnValue(5_000_000 + 6 * 60 * 1000);
    fireEvent.click(screen.getByRole('button', { name: 'Uploaded paper' }));
    await waitFor(() => expect(getUrl).toHaveBeenCalledWith('f1'));
    dateNow.mockRestore();
  });
});

describe('M10 shortcuts and L4 mode switch', () => {
  it('switching an answered question to an empty mode saves that mode, so the server matches what is shown', async () => {
    getWs.mockResolvedValue(ws({ answers: [{ questionId: 'q1', mode: 'TYPED', text: 'x', version: 2 }] }));
    saveAnswer.mockResolvedValue({ questionId: 'q1', mode: 'PHOTO', version: 3 });
    await ready();
    mode('Photo');
    await waitFor(() => expect(saveAnswer).toHaveBeenCalledWith('p1', 'q1', { mode: 'PHOTO', fileIds: [], baseVersion: 2 }), { timeout: 3000 });
  });
});

describe('M9 finish dialog is a real modal', () => {
  it('traps focus, makes the page inert, closes on Escape and gives focus back', async () => {
    saveAnswer.mockResolvedValue({ questionId: 'q1', mode: 'TYPED', version: 1 });
    await ready();
    const opener = screen.getByRole('button', { name: 'Finish and check' });
    opener.focus();
    fireEvent.click(opener);
    const dialog = await screen.findByRole('dialog');
    expect(dialog.contains(document.activeElement)).toBe(true);
    const root = document.body.firstElementChild as HTMLElement;
    expect(root.hasAttribute('inert')).toBe(true);
    expect(document.body.style.overflow).toBe('hidden');
    // shortcuts behind the dialog do nothing
    fireEvent.keyDown(window, { key: 'ArrowDown', altKey: true });
    expect(screen.queryByRole('heading', { name: 'Question 2(a)' })).toBeNull();
    // Tab from the last focusable wraps to the first
    const focusables = Array.from(dialog.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input:not([disabled])'));
    focusables[focusables.length - 1].focus();
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(document.activeElement).toBe(focusables[0]);
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(root.hasAttribute('inert')).toBe(false);
    expect(document.body.style.overflow).toBe('');
    expect(document.activeElement).toBe(opener);
  });
});
