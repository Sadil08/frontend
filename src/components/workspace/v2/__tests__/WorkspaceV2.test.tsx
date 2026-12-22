// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => '/my-papers/p1/workspace' }));
vi.mock('@/services/myPaperService', () => ({ myPaperService: { getWorkspace: vi.fn(), saveAnswer: vi.fn(), mark: vi.fn() } }));
vi.mock('@/services/uploadService', () => ({ uploadService: { upload: vi.fn(), getUrl: vi.fn() } }));

import WorkspaceView from '../../WorkspaceView';
import { myPaperService } from '@/services/myPaperService';

const getWs = myPaperService.getWorkspace as unknown as ReturnType<typeof vi.fn>;
const saveAnswer = myPaperService.saveAnswer as unknown as ReturnType<typeof vi.fn>;

const questions = [
  { id: 'q1', number: '1', partLabel: '', label: '1', text: 'Solve $x^2 = 4$', maxMarks: 3 },
  { id: 'q2', number: '2', partLabel: 'a', label: '2(a)', text: 'Find AB from the diagram', maxMarks: 2, hasDiagram: true },
];
const workspace = (over: Record<string, unknown> = {}) => ({
  paper: {
    id: 'p1',
    title: 'June P1',
    files: [
      { fileId: 'f1', role: 'QUESTION_PAPER', contentType: 'image/png', filename: 'page1.png' },
      { fileId: 'f2', role: 'QUESTION_PAPER', contentType: 'application/pdf', filename: 'paper.pdf' },
    ],
  },
  questions,
  answers: [],
  fileUrls: { f1: '/api/uploads/f1/content?sig=1', f2: '/api/uploads/f2/content?sig=1' },
  ...over,
});

beforeEach(() => {
  HTMLCanvasElement.prototype.getContext = (() => null) as never;
  vi.resetAllMocks();
  localStorage.clear();
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1180 });
  getWs.mockResolvedValue(workspace());
  saveAnswer.mockResolvedValue({ questionId: 'q1', mode: 'TYPED', version: 1 });
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  document.documentElement.removeAttribute('data-theme');
});

async function ready() {
  render(<WorkspaceView paperId="p1" />);
  await screen.findByTestId('workspace-v2');
}
const radio = (name: string) => screen.getByRole('radio', { name });

describe('v2 workspace', () => {
  it('shows the new layout by default: list, paper, pad, toolbar above the pad, save text', async () => {
    await ready();
    expect(screen.getByRole('navigation', { name: 'Questions' })).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Paper' })).toBeTruthy();
    const pad = screen.getByRole('region', { name: 'Answer pad' });
    expect(within(pad).getByRole('toolbar', { name: 'Writing tools' })).toBeTruthy();
    expect(within(pad).getByTestId('save-status')).toBeTruthy();
    expect(radio('Write').getAttribute('aria-checked')).toBe('true');
    expect(screen.getByRole('heading', { name: 'June P1' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Back to the paper' }).getAttribute('href')).toBe('/my-papers/p1');
  });

  it('offers "Upload whole sheet" only while the paper can still be answered', async () => {
    getWs.mockResolvedValue(workspace({ paper: { ...workspace().paper, status: 'READY' } }));
    await ready();
    expect(screen.getByRole('button', { name: 'Upload whole sheet' })).toBeTruthy();
    cleanup();
    getWs.mockResolvedValue(workspace({ paper: { ...workspace().paper, status: 'FAILED' } }));
    await ready();
    expect(screen.queryByRole('button', { name: 'Upload whole sheet' })).toBeNull();
  });

  it('a hand resting on the screen while the pen writes does not press buttons', async () => {
    getWs.mockResolvedValue(workspace({ paper: { ...workspace().paper, status: 'READY' } }));
    await ready();
    const root = screen.getByTestId('workspace-v2');
    const pen = new MouseEvent('pointermove', { bubbles: true });
    Object.defineProperty(pen, 'pointerType', { value: 'pen' });
    root.dispatchEvent(pen);
    fireEvent.click(screen.getByRole('button', { name: 'Upload whole sheet' }));
    expect(screen.queryByText(/Already answered the whole paper/)).toBeNull();
  });

  it('keeps the old workspace when the escape hatch (?ui=off) is stored', async () => {
    localStorage.setItem('edify.ui', 'off');
    render(<WorkspaceView paperId="p1" />);
    await screen.findByRole('navigation', { name: 'Questions' });
    expect(screen.queryByTestId('workspace-v2')).toBeNull();
  });

  it('Photo, Type and Write switch the pad; the symbol bar edits the typed answer and it autosaves', async () => {
    await ready();
    fireEvent.click(radio('Type'));
    const box = screen.getByLabelText(/Your answer/) as HTMLTextAreaElement;
    expect(screen.getByRole('toolbar', { name: 'Maths symbols' })).toBeTruthy();
    fireEvent.change(box, { target: { value: 'x = 2' } });
    box.setSelectionRange(5, 5);
    fireEvent.click(screen.getByRole('button', { name: 'Insert squared' }));
    expect((screen.getByLabelText(/Your answer/) as HTMLTextAreaElement).value).toBe('x = 2²');
    fireEvent.click(screen.getByRole('button', { name: 'Insert fraction' }));
    expect((screen.getByLabelText(/Your answer/) as HTMLTextAreaElement).value).toBe('x = 2²\\frac{}{}');
    await waitFor(() => expect(saveAnswer).toHaveBeenCalledWith('p1', 'q1', { mode: 'TYPED', text: 'x = 2²\\frac{}{}', baseVersion: 0 }), { timeout: 3000 });
    fireEvent.click(radio('Photo'));
    expect(screen.getByTestId('photo-panel')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Take a photo/ })).toBeTruthy();
    fireEvent.click(radio('Write'));
    expect(screen.getByTestId('pen-canvas')).toBeTruthy();
  });

  it('Uploaded paper shows the image page and the PDF frame so a diagram can be looked at', async () => {
    await ready();
    fireEvent.click(radio('Uploaded paper'));
    const body = screen.getByTestId('paper-body');
    expect(within(body).getByAltText('Uploaded paper: page1.png')).toBeTruthy();
    expect(body.querySelector('iframe')?.getAttribute('title')).toBe('Uploaded paper: paper.pdf');
    expect(within(body).getByRole('link', { name: /Open paper.pdf in a new tab/ })).toBeTruthy();
  });

  it('a question with a diagram offers a one-tap way to the uploaded paper', async () => {
    await ready();
    fireEvent.click(screen.getByRole('button', { name: /^2\(a\)/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'See it in the uploaded paper' }));
    expect(within(screen.getByTestId('paper-body')).getByAltText('Uploaded paper: page1.png')).toBeTruthy();
  });

  it('left-handed layout is a setting that sticks', async () => {
    await ready();
    const root = screen.getByTestId('workspace-v2');
    expect(root.getAttribute('data-hand')).toBe('right');
    fireEvent.click(screen.getByRole('button', { name: 'Workspace settings' }));
    fireEvent.click(await screen.findByLabelText(/Left-handed layout/));
    expect(root.getAttribute('data-hand')).toBe('left');
    expect(localStorage.getItem('edify.ws.hand')).toBe('left');
  });

  it('Finger draws toggles from the toolbar and is remembered', async () => {
    await ready();
    const btn = screen.getByRole('button', { name: 'Finger draws' });
    expect(btn.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(btn);
    expect(btn.getAttribute('aria-pressed')).toBe('true');
    expect(localStorage.getItem('edify.ws.finger')).toBe('1');
  });

  it('the theme toggle in the toolbar switches Day and Night', async () => {
    document.documentElement.setAttribute('data-theme', 'day');
    await ready();
    fireEvent.click(screen.getByRole('button', { name: 'Switch to night' }));
    expect(localStorage.getItem('edify.theme')).toBe('night');
  });

  it('on a phone with nothing saved the answer starts in Photo, and remembers the last mode', async () => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 390 });
    await ready();
    expect(radio('Photo').getAttribute('aria-checked')).toBe('true');
    fireEvent.click(radio('Type'));
    expect(localStorage.getItem('edify.ws.mode')).toBe('TYPED');
    cleanup();
    getWs.mockResolvedValue(workspace());
    await ready();
    expect(radio('Type').getAttribute('aria-checked')).toBe('true');
  });

  it('a saved answer keeps its own mode on a phone', async () => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 390 });
    getWs.mockResolvedValue(workspace({ answers: [{ questionId: 'q1', mode: 'STYLUS', strokesJson: '', version: 2 }] }));
    await ready();
    expect(radio('Write').getAttribute('aria-checked')).toBe('true');
  });

  it('shows the offline state in words and tries again when the connection returns', async () => {
    await ready();
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: false });
    act(() => {
      window.dispatchEvent(new Event('offline'));
    });
    expect(screen.getByTestId('save-status').textContent).toMatch(/Offline/);
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: true });
    act(() => {
      window.dispatchEvent(new Event('online'));
    });
    expect(screen.getByTestId('save-status').textContent).not.toMatch(/Offline/);
  });

  it('keeps Alt+Arrow question shortcuts and the question count', async () => {
    await ready();
    expect(screen.getByRole('navigation', { name: 'Questions' }).textContent).toContain('0 of 2 answered');
    await act(async () => {}); // the key listener is added by an effect: let it run first (slow CI)
    fireEvent.keyDown(window, { key: 'ArrowDown', altKey: true });
    expect(screen.getByRole('heading', { name: 'Question 2(a)' })).toBeTruthy();
  });
});
