// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

vi.mock('@/services/jobService', () => ({ jobService: { getResult: vi.fn() } }));
vi.mock('@/services/mistakeService', () => ({ mistakeService: { create: vi.fn() } }));
import ResultView from '../ResultView';
import { jobService } from '@/services/jobService';
import { mistakeService } from '@/services/mistakeService';

const getResult = jobService.getResult as unknown as ReturnType<typeof vi.fn>;
const create = mistakeService.create as unknown as ReturnType<typeof vi.fn>;

const result = (over: Record<string, unknown> = {}) => ({
  jobId: 'j1', paperId: 'p1', schemeSource: 'AI', totalAwarded: 5, totalAvailable: 8, percent: 63,
  perQuestion: [
    { questionId: 'q1', label: '1', awarded: 3, max: 3, reasons: ['All steps shown'], schemeLines: ['M1 method'], feedback: 'Great', flags: [] },
    { questionId: 'q2', label: '2(a)', awarded: 2, max: 5, reasons: ['Missed $x^2$ term'], schemeLines: ['M1 differentiates', 'A1 answer'], feedback: 'Check powers', flags: ['NEEDS_REVIEW'] },
  ],
  coach: {
    summary: 'Work on differentiation.',
    practiceTopics: [{ topic: 'Differentiation', subject: 'MATHS', reason: 'lost marks on powers' }],
    diagrams: [{ questionId: 'q2', type: 'graph', spec: { points: [[0, 0], [1, 1], [2, 4]] } }, { questionId: 'q1', type: 'venn', spec: {} }],
  },
  ...over,
});

beforeEach(() => { vi.resetAllMocks(); getResult.mockResolvedValue(result()); });
afterEach(cleanup);

describe('ResultView', () => {
  it('renders marks, percent, the submitted-only note and a clear AI scheme label', async () => {
    render(<ResultView jobId="j1" />);
    expect((await screen.findByTestId('score-marks')).textContent).toBe('5 / 8');
    expect(screen.getByTestId('score-percent').textContent).toBe('63%');
    expect(screen.getByTestId('percent-note').textContent).toMatch(/only counts the questions you answered and submitted/);
    expect(screen.getByTestId('scheme-source').textContent).toMatch(/AI-written scheme/);
    expect(screen.getByText(/not the official one/)).toBeTruthy();
  });

  it('labels an uploaded scheme as official, with no AI warning', async () => {
    getResult.mockResolvedValue(result({ schemeSource: 'UPLOADED' }));
    render(<ResultView jobId="j1" />);
    expect((await screen.findByTestId('scheme-source')).textContent).toMatch(/Official scheme/);
    expect(screen.queryByText(/not the official one/)).toBeNull();
  });

  it('shows flags, and an accordion with reasons, scheme lines and feedback', async () => {
    render(<ResultView jobId="j1" />);
    await screen.findByTestId('score-marks');
    expect(screen.getByTestId('flag').textContent).toMatch(/not sure about this mark/);
    expect(screen.queryByText('M1 differentiates')).toBeNull();
    const btn = screen.getByRole('button', { name: /Question 2\(a\)/ });
    expect(btn.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(btn);
    expect(btn.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByText('M1 differentiates')).toBeTruthy();
    expect(screen.getByText('A1 answer')).toBeTruthy();
    expect(screen.getByText('Check powers')).toBeTruthy();
    expect(document.querySelector('[data-math]')).toBeTruthy(); // KaTeX rendered the reason
  });

  it('save to notebook posts the tag and note, and shows the saved state', async () => {
    create.mockResolvedValue(undefined);
    render(<ResultView jobId="j1" />);
    fireEvent.click(await screen.findByRole('button', { name: /Question 2\(a\)/ }));
    expect(screen.queryByRole('button', { name: /Save question 1 to notebook/ })).toBeNull(); // full marks
    fireEvent.click(screen.getByRole('button', { name: 'Save question 2(a) to notebook' }));
    expect((screen.getByRole('button', { name: 'Save' }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole('radio', { name: 'Concept' }));
    fireEvent.change(screen.getByLabelText('Note (optional)'), { target: { value: ' forgot power rule ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(screen.getByText(/Saved to your notebook/)).toBeTruthy());
    expect(create).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledWith({ jobId: 'j1', questionId: 'q2', tag: 'CONCEPT', note: 'forgot power rule' });
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull(); // cannot double-post
  });

  it('shows the coach summary, topics, a graph svg, a text fallback, and a disabled video button', async () => {
    render(<ResultView jobId="j1" />);
    await screen.findByTestId('score-marks');
    expect(screen.getByText('Work on differentiation.')).toBeTruthy();
    expect(screen.getByText('Differentiation')).toBeTruthy();
    expect(document.querySelector('svg[role="img"] polyline')).toBeTruthy();
    expect(screen.getByTestId('diagram-fallback').textContent).toMatch(/venn/);
    const video = screen.getByRole('button', { name: /Video of weak questions \(coming soon\)/ }) as HTMLButtonElement;
    expect(video.disabled).toBe(true);
  });

  it('offers a retry when the result cannot load', async () => {
    getResult.mockRejectedValueOnce(new Error('We could not find that.')).mockResolvedValue(result());
    render(<ResultView jobId="j1" />);
    expect((await screen.findByRole('alert')).textContent).toMatch(/could not find/);
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByTestId('score-marks')).toBeTruthy();
  });
});
