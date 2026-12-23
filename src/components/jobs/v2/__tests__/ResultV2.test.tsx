// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { ToastProvider } from '@/ui/v2';

const push = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push, replace: vi.fn() }) }));
vi.mock('@/services/noteService', () => ({ noteService: { create: vi.fn() } }));
vi.mock('@/services/jobService', () => ({ jobService: { getResult: vi.fn() } }));
vi.mock('@/services/mistakeService', () => ({ mistakeService: { create: vi.fn() } }));
vi.mock('@/services/myPaperService', () => ({ myPaperService: { getWorkspace: vi.fn() } }));
// @ts-ignore the mock API is plain JS (it is shared with the headless gate)
import { RESULTS } from '../../../../../scripts/mock-api.mjs';
import ResultV2 from '../ResultV2';
import { FailedJob } from '../JobViewV2';
import { jobService } from '@/services/jobService';
import { mistakeService } from '@/services/mistakeService';
import { myPaperService } from '@/services/myPaperService';

const getResult = jobService.getResult as unknown as ReturnType<typeof vi.fn>;
const create = mistakeService.create as unknown as ReturnType<typeof vi.fn>;
const getWorkspace = myPaperService.getWorkspace as unknown as ReturnType<typeof vi.fn>;

function setViewport(phone: boolean, reduced = false) {
  window.matchMedia = ((q: string) => ({
    matches: q.includes('max-width') ? phone : q.includes('reduce') ? reduced : false,
    media: q,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    onchange: null,
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
}
const result = (key: keyof typeof RESULTS) => ({ jobId: key, paperId: `paper-${key}`, ...RESULTS[key] });
async function show(key: keyof typeof RESULTS) {
  getResult.mockResolvedValue(result(key));
  render(
    <ToastProvider>
      <ResultV2 jobId={key} />
    </ToastProvider>,
  );
  await screen.findByTestId('result-v2');
}

beforeEach(() => {
  vi.resetAllMocks();
  localStorage.clear();
  setViewport(false, true);
  getWorkspace.mockRejectedValue(new Error('no workspace'));
});
afterEach(() => {
  cleanup();
  document.body.style.overflow = '';
});

describe('ResultV2 states', () => {
  it('full marks: calm confirmation, no lost-mark circles, no notebook action', async () => {
    await show('full');
    expect(screen.getByTestId('score-marks').getAttribute('aria-label')).toBe('8 out of 8 marks');
    expect(screen.getByText('Full marks on everything you submitted')).toBeTruthy();
    expect(screen.queryByTestId('add-to-notebook')).toBeNull();
    expect(document.querySelector('[data-circle]')).toBeNull();
    expect(screen.queryByText(/written by AI/)).toBeNull();
    expect(screen.getByTestId('scheme-source').textContent).toMatch(/Official scheme/);
  });

  it('partial: AI scheme callout, circled lost marks, review count, not-submitted left out of the total', async () => {
    await show('partial');
    expect(screen.getByTestId('score-marks').getAttribute('aria-label')).toBe('9 out of 18 marks');
    expect(screen.getByTestId('score-percent').textContent).toBe('50%');
    expect(screen.getByTestId('percent-note').textContent).toMatch(/only counts the questions you answered/);
    expect(screen.getByText('Marked with a scheme written by AI')).toBeTruthy();
    expect(screen.getByText('1 question needs a second look')).toBeTruthy();
    expect(screen.getByText('1 question was not submitted')).toBeTruthy();
    expect(document.querySelectorAll('[data-circle]').length).toBeGreaterThanOrEqual(3);
    const skipped = screen.getAllByTestId('question-tile').find((t) => t.getAttribute('data-status') === 'not-submitted')!;
    expect(skipped.getAttribute('aria-label')).toBe('Question 3: not submitted, left out of your total');
  });

  it('review pending: the tile and the script carry a wavy mark and a word, not colour alone', async () => {
    await show('review');
    expect(screen.getByText('2 questions need a second look')).toBeTruthy();
    const tile = screen.getAllByTestId('question-tile')[1];
    expect(tile.getAttribute('aria-label')).toMatch(/needs a second look/);
    expect(within(tile).getByText('Second look')).toBeTruthy();
    expect(document.querySelector('[data-glyph="wave"]')).toBeTruthy();
  });

  it('nothing submitted: says so and shows no score', async () => {
    await show('empty');
    expect(screen.getByTestId('score-marks').textContent).toBe('No marks yet');
    expect(screen.getByText('Nothing was submitted')).toBeTruthy();
    expect(screen.queryByTestId('score-percent')).toBeNull();
  });

  it('zero marks is a score, not "no score"', async () => {
    await show('none');
    expect(screen.getByTestId('score-marks').getAttribute('aria-label')).toBe('0 out of 5 marks');
  });

  it('a result that cannot load shows a calm error and retries', async () => {
    getResult.mockRejectedValueOnce(new Error('We could not reach the server.')).mockResolvedValue(result('full'));
    render(
      <ToastProvider>
        <ResultV2 jobId="full" />
      </ToastProvider>,
    );
    expect(await screen.findByText('We could not load your result')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await screen.findByTestId('result-v2');
  });

  it('a failed job says the credit came back and never shows the raw error', () => {
    render(<FailedJob paperId="p1" />);
    const box = screen.getByRole('alert');
    expect(box.textContent).toMatch(/credit has been returned/);
    expect(screen.getByRole('link', { name: 'Try marking again' }).getAttribute('href')).toBe('/my-papers/p1?step=mark');
    expect(document.body.textContent).not.toMatch(/Exception|secret/);
  });
});

describe('accessible labels', () => {
  it('every mark on the script is a named button that says what it is; glyphs are never the only carrier', async () => {
    await show('partial');
    const marks = screen.getAllByRole('button', { name: /^[MAB][0-9] (awarded|lost), .* mark.*Open explanation$/ });
    expect(marks.length).toBeGreaterThanOrEqual(10);
    const lost = screen.getAllByRole('button', { name: /^A1 lost, accuracy mark: gradient = 6x/ });
    expect(lost.length).toBe(1);
    expect(marks.every((b) => b.getAttribute('aria-pressed') !== null)).toBe(true);
    // decorative svgs are hidden, labelled ones are images
    document.querySelectorAll('svg').forEach((s) => {
      expect(s.getAttribute('aria-hidden') === 'true' || s.getAttribute('role') === 'img').toBe(true);
    });
  });

  it('every status tile has a word and a shape (svg) inside it', async () => {
    await show('partial');
    for (const tile of screen.getAllByTestId('question-tile')) {
      expect(tile.querySelector('svg')).toBeTruthy();
      expect((tile.textContent ?? '').trim().length).toBeGreaterThan(3);
      expect(tile.getAttribute('aria-label')).toMatch(/^Question /);
    }
  });

  it('the pen circle is announced as lost marks, and the score numerals as one phrase', async () => {
    await show('partial');
    expect(document.body.textContent).toMatch(/Circled, marks lost/);
    expect(screen.getByTestId('score-marks').getAttribute('role')).toBe('img');
  });
});

describe('why-panel', () => {
  it('on wide screens selecting a mark updates the inline panel and moves focus to its heading', async () => {
    await show('partial');
    const panel = screen.getByTestId('why-inline');
    expect(within(panel).getByRole('heading', { level: 2 }).textContent).toBe('Question 2(a)');
    fireEvent.click(screen.getByRole('button', { name: 'Why question 2(b) got these marks' }));
    await waitFor(() => expect(within(screen.getByTestId('why-inline')).getByRole('heading', { level: 2 }).textContent).toBe('Question 2(b)'));
    expect(screen.queryByTestId('sheet')).toBeNull();
  });

  it('lists each scheme line with earned or lost in words, and says when it only inferred them', async () => {
    await show('partial');
    const lines = within(screen.getByTestId('scheme-lines')).getAllByRole('listitem');
    expect(lines[0].textContent).toMatch(/M1.*Earned.*differentiates correctly/);
    expect(lines[1].textContent).toMatch(/A1.*Lost/);
    expect(screen.queryByTestId('inferred-note')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Why question 2(b) got these marks' }));
    expect((await screen.findByTestId('inferred-note')).textContent).toMatch(/follow the order of the scheme/);
  });

  it('on phones there is no inline panel: a mark opens a bottom sheet, Escape closes it', async () => {
    setViewport(true, true);
    await show('partial');
    expect(screen.queryByTestId('why-inline')).toBeNull();
    expect(screen.queryByTestId('sheet')).toBeNull();
    fireEvent.click(screen.getAllByTestId('question-tile')[1]);
    const sheet = await screen.findByTestId('sheet');
    expect(within(sheet).getByRole('dialog').getAttribute('aria-modal')).toBe('true');
    expect(within(sheet).getByText('Question 2(a)')).toBeTruthy();
    act(() => {
      fireEvent.keyDown(document, { key: 'Escape' });
    });
    await waitFor(() => expect(screen.queryByTestId('sheet')).toBeNull());
  });

  it('shows the student\'s own working and the question when the workspace loads', async () => {
    getWorkspace.mockResolvedValue({
      paper: {},
      questions: [{ id: 'q2', number: '2', partLabel: 'a', text: 'Find the stationary point', maxMarks: 5 }],
      answers: [{ questionId: 'q2', mode: 'TYPED', text: 'dy/dx = 3x^2 - 9', version: 1 }],
      fileUrls: {},
    });
    await show('partial');
    await waitFor(() => expect(document.body.textContent).toContain('dy/dx'));
    expect(document.querySelector('[data-math]')).toBeTruthy(); // the power is typeset
    expect(screen.getByText(/Find the stationary point/)).toBeTruthy();
  });
});

describe('add to notebook', () => {
  it('is offered only where marks were lost, posts the chosen cause and note, and then shows saved', async () => {
    create.mockResolvedValue(undefined);
    await show('partial');
    fireEvent.click(screen.getByTestId('add-to-notebook'));
    const form = screen.getByTestId('notebook-form');
    const save = within(form).getByRole('button', { name: 'Save to notebook' }) as HTMLButtonElement;
    expect(save.disabled).toBe(true);
    const radios = within(form).getAllByRole('radio');
    expect(radios).toHaveLength(4);
    fireEvent.click(radios[2]);
    expect(radios[2].getAttribute('aria-checked')).toBe('true');
    fireEvent.change(within(form).getByLabelText('Note (optional)'), { target: { value: ' slipped ' } });
    fireEvent.click(save);
    await screen.findByTestId('notebook-saved');
    expect(create).toHaveBeenCalledWith({ jobId: 'partial', questionId: 'q2', tag: 'METHOD', note: 'slipped' });
  });

  it('keyboard: arrow keys move the cause, one tab stop', async () => {
    await show('partial');
    fireEvent.click(screen.getByTestId('add-to-notebook'));
    const radios = screen.getAllByRole('radio');
    expect(radios.filter((r) => r.tabIndex === 0)).toHaveLength(1);
    fireEvent.keyDown(radios[0].parentElement!, { key: 'ArrowRight' });
    expect(radios[0].getAttribute('aria-checked')).toBe('true');
    fireEvent.keyDown(radios[0].parentElement!, { key: 'ArrowRight' });
    expect(radios[1].getAttribute('aria-checked')).toBe('true');
  });

  it('a failed save keeps the form and says so', async () => {
    create.mockRejectedValue(new Error('Too many requests.'));
    await show('partial');
    fireEvent.click(screen.getByTestId('add-to-notebook'));
    fireEvent.click(screen.getAllByRole('radio')[0]);
    fireEvent.click(screen.getByRole('button', { name: 'Save to notebook' }));
    expect(await screen.findByText('Too many requests.')).toBeTruthy();
    expect(screen.getByTestId('notebook-form')).toBeTruthy();
  });

  it('a question with full marks has no notebook action', async () => {
    await show('partial');
    fireEvent.click(screen.getAllByTestId('question-tile')[0]);
    await waitFor(() => expect(within(screen.getByTestId('why-inline')).getByRole('heading', { level: 2 }).textContent).toBe('Question 1'));
    expect(screen.queryByTestId('add-to-notebook')).toBeNull();
  });
});

describe('first view and reduced motion', () => {
  it('with reduced motion the numerals show the final value at once and nothing draws on', async () => {
    await show('partial');
    expect(screen.getByTestId('score-marks').textContent).toMatch(/^9\s*\/\s*18$/);
    expect(document.querySelector('.v2-draw')).toBeNull();
  });

  it('the first view draws on and remembers it, a later view does not', async () => {
    setViewport(false, false);
    await show('partial');
    expect(document.querySelector('.v2-draw')).toBeTruthy();
    expect(localStorage.getItem('edify.result.seen.partial')).toBe('1');
    cleanup();
    await show('partial');
    expect(document.querySelector('.v2-draw')).toBeNull();
  });
});
