// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { stackCentres } from '../annotateLayout';
import { placedMarks } from '../resultModel';
import AnnotatedWork from '../AnnotatedWork';
import MarkedScript from '../MarkedScript';
import type { QuestionResult } from '@/types/marking';

afterEach(cleanup);

describe('stackCentres', () => {
  it('keeps marks apart, in order, inside the image', () => {
    expect(stackCentres([100, 110, 400], 46, 600)).toEqual([100, 146, 400]);
    const tight = stackCentres([10, 20, 590], 46, 600);
    expect(tight[0]).toBeGreaterThanOrEqual(23);
    expect(tight[1] - tight[0]).toBeGreaterThanOrEqual(46);
    expect(tight[2]).toBeLessThanOrEqual(577);
  });
  it('returns positions in the input order', () => {
    expect(stackCentres([400, 100], 46, 600)).toEqual([400, 100]);
  });
  it('squeezes a crowd back up from the bottom', () => {
    const y = stackCentres([580, 585, 590], 46, 600);
    expect(Math.max(...y)).toBeLessThanOrEqual(577);
    expect(y[1] - y[0]).toBeGreaterThanOrEqual(46);
  });
});

const q = (over: Partial<QuestionResult> = {}): QuestionResult => ({
  questionId: '1',
  label: '1(a)',
  awarded: 1,
  max: 2,
  reasons: ['M1 earned: used the formula', 'A1 lost: arithmetic slip', 'hmm'],
  schemeLines: ['M1 formula', 'A1 answer'],
  flags: [],
  placements: [
    { reason: 0, line: 1, image: 0, box: [100, 50, 160, 900] },
    { reason: 1, line: 2, image: 0, box: [300, 50, 360, 900] },
    { reason: 2, line: 2, image: 0, box: [300, 50, 360, 900] },
    { reason: 9, line: 1 },
  ],
  ...over,
});

describe('placedMarks', () => {
  it('keeps reasons with a clear verdict and reads the code', () => {
    const m = placedMarks(q());
    expect(m.map((x) => [x.code, x.state])).toEqual([['M1', 'awarded'], ['A1', 'lost']]);
    expect(m[0].text).toBe('earned: used the formula');
  });
  it('names a lost mark by the mark it was, not by the marker\'s 0', () => {
    const m = placedMarks({
      reasons: ['B0 lost: wrong s', 'M0 lost: no root n', 'A0 lost: wrong interval', 'B1 earned: mean'],
      placements: [0, 1, 2, 3].map((r) => ({ reason: r, line: r + 1 })),
    });
    expect(m.map((x) => x.code)).toEqual(['B1', 'M1', 'A1', 'B1']);
  });
  it('is empty without placements', () => {
    expect(placedMarks(q({ placements: undefined }))).toEqual([]);
  });
});

describe('AnnotatedWork', () => {
  it('shows each mark as a button beside the work and opens the explanation', () => {
    const onSelect = vi.fn();
    render(<AnnotatedWork images={['/a.png']} marks={placedMarks(q())} label="1(a)" selected={false} draw={false} onSelect={onSelect} />);
    expect(screen.getByAltText('Your handwritten answer to question 1(a)')).toBeTruthy();
    const rows = screen.getAllByTestId('margin-row');
    expect(rows).toHaveLength(2);
    fireEvent.click(within(rows[0]).getByRole('button'));
    expect(onSelect).toHaveBeenCalled();
  });
  it('highlights the lines only for the selected question', () => {
    const { container, rerender } = render(<AnnotatedWork images={['/a.png']} marks={placedMarks(q())} label="1(a)" selected={false} draw={false} onSelect={() => {}} />);
    expect(container.querySelectorAll('span[aria-hidden="true"].absolute')).toHaveLength(0);
    rerender(<AnnotatedWork images={['/a.png']} marks={placedMarks(q())} label="1(a)" selected draw={false} onSelect={() => {}} />);
    expect(container.querySelectorAll('span[aria-hidden="true"].absolute').length).toBeGreaterThan(0);
  });
  it('puts marks on the page they belong to', () => {
    const marks = placedMarks(q({ placements: [{ reason: 0, line: 1, image: 1, box: [100, 50, 160, 900] }] }));
    render(<AnnotatedWork images={['/a.png', '/b.png']} marks={marks} label="1(a)" selected={false} draw={false} onSelect={() => {}} />);
    const pages = screen.getAllByTestId('annotated-page');
    expect(within(pages[0]).queryAllByTestId('margin-row')).toHaveLength(0);
    expect(within(pages[1]).queryAllByTestId('margin-row')).toHaveLength(1);
  });
});

describe('MarkedScript with placements', () => {
  it('uses the annotated work when there are images and boxes, and falls back when there are none', () => {
    const work = { '1': { images: ['/a.png'] } };
    const { rerender } = render(<MarkedScript questions={[q()]} work={work} selected={null} onSelect={() => {}} draw={false} />);
    expect(screen.getByTestId('annotated-work')).toBeTruthy();
    rerender(<MarkedScript questions={[q({ placements: undefined })]} work={work} selected={null} onSelect={() => {}} draw={false} />);
    expect(screen.queryByTestId('annotated-work')).toBeNull();
  });
  it('marks typed answers line by line', () => {
    const typed = q({ placements: [{ reason: 0, line: 1 }, { reason: 1, line: 2 }] });
    render(<MarkedScript questions={[typed]} work={{ '1': { typed: 'x = 2\ny = 5' } }} selected={null} onSelect={() => {}} draw={false} />);
    const lines = within(screen.getByTestId('typed-marked')).getAllByRole('listitem');
    expect(lines).toHaveLength(2);
    expect(within(lines[0]).getAllByRole('button').length).toBeGreaterThan(0);
  });
});
