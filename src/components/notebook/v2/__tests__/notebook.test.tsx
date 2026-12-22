// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { ToastProvider } from '@/ui/v2';
import type { Mistake } from '@/types/marking';

vi.mock('@/services/mistakeService', () => ({ mistakeService: { remove: vi.fn() } }));
// @ts-ignore the mock API is plain JS (it is shared with the headless gate)
import { MISTAKES } from '../../../../../scripts/mock-api.mjs';
import { NotebookBody } from '../NotebookV2';
import { mistakeService } from '@/services/mistakeService';
import {
  applyFilters,
  crossCount,
  emptyKind,
  FIXED_KEY,
  lostLabel,
  NO_FILTERS,
  readFixed,
  recoveredSummary,
  topicFilters,
  writeFixed,
} from '../notebookModel';

const remove = mistakeService.remove as unknown as ReturnType<typeof vi.fn>;
const all = MISTAKES as Mistake[];

function mount(list: Mistake[] | null, setData = vi.fn()) {
  render(
    <ToastProvider>
      <NotebookBody list={list} loading={false} error={null} reload={() => undefined} setData={setData} />
    </ToastProvider>,
  );
  return setData;
}

beforeEach(() => {
  vi.resetAllMocks();
  localStorage.clear();
});
afterEach(cleanup);

describe('notebookModel', () => {
  it('computes marks recovered from the fixed set', () => {
    const none = recoveredSummary(all, new Set());
    expect(none).toMatchObject({ lost: 3 + 3 + 4 + 2 + 4, recovered: 0, fixed: 0, percent: 0, allFixed: false });
    const some = recoveredSummary(all, new Set(['m1', 'm3']));
    expect(some).toMatchObject({ recovered: 7, fixed: 2, percent: 44 });
    expect(recoveredSummary(all, new Set(all.map((m) => m.id))).allFixed).toBe(true);
    expect(recoveredSummary([], new Set())).toMatchObject({ lost: 0, percent: 0, allFixed: false });
  });
  it('persists the fixed set safely', () => {
    const store = new Map<string, string>();
    const s = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) };
    writeFixed(s, new Set(['a', 'b']));
    expect([...readFixed(s)]).toEqual(['a', 'b']);
    store.set(FIXED_KEY, '{not json');
    expect(readFixed(s).size).toBe(0);
    store.set(FIXED_KEY, JSON.stringify([1, 'x', null]));
    expect([...readFixed(s)]).toEqual(['x']);
    expect(() => writeFixed({ getItem: () => null, setItem: () => { throw new Error('full'); } }, new Set(['a']))).not.toThrow();
    expect(readFixed(undefined).size).toBe(0);
  });
  it('filters by topic, cause and fixed status', () => {
    const fixed = new Set(['m1']);
    expect(applyFilters(all, NO_FILTERS, fixed).map((m) => m.id)).toEqual(['m2', 'm3', 'm4', 'm5']);
    expect(applyFilters(all, { topic: null, tag: null, status: 'fixed' }, fixed).map((m) => m.id)).toEqual(['m1']);
    expect(applyFilters(all, { topic: null, tag: 'CARELESS', status: 'all' }, fixed).map((m) => m.id)).toEqual(['m1', 'm5']);
    expect(applyFilters(all, { topic: 'MATHS/Moments', tag: null, status: 'all' }, fixed).map((m) => m.id)).toEqual(['m3']);
  });
  it('lists topics, most entries first, and picks the right empty state', () => {
    expect(topicFilters([...all, all[0]])[0]).toMatchObject({ topic: 'Differentiation', count: 2 });
    const ids = new Set(all.map((m) => m.id));
    expect(emptyKind([], [], NO_FILTERS, new Set())).toBe('none-saved');
    expect(emptyKind(all, [], NO_FILTERS, ids)).toBe('all-fixed');
    expect(emptyKind(all, [], { ...NO_FILTERS, tag: 'TIME' }, new Set())).toBe('no-match');
    expect(emptyKind(all, [all[0]], NO_FILTERS, new Set())).toBeNull();
  });
  it('words the lost marks and caps the crosses', () => {
    expect(lostLabel({ awarded: 2, max: 5 })).toBe('3 marks lost, 2 out of 5');
    expect(lostLabel({ awarded: 2, max: 3 })).toBe('1 mark lost, 2 out of 3');
    expect(crossCount(9)).toBe(5);
    expect(crossCount(0)).toBe(0);
  });
});

describe('NotebookV2', () => {
  it('shows a card per mistake with cause, topic, lost marks (words + crosses) and the note', () => {
    mount(all);
    const cards = screen.getAllByTestId('mistake');
    expect(cards).toHaveLength(5);
    const first = cards[0];
    expect(within(first).getByText('Question 2(a)')).toBeTruthy();
    expect(within(first).getByText('To fix')).toBeTruthy();
    expect(within(first).getByText('Careless')).toBeTruthy();
    expect(within(first).getByRole('img', { name: '3 marks lost, 2 out of 5' })).toBeTruthy();
    expect(first.querySelectorAll('[data-glyph="cross"]')).toHaveLength(3);
    expect(within(first).getByText('Check the arithmetic on the last line.')).toBeTruthy();
    expect(within(first).getByRole('button', { name: 'Retry question 2(a)' })).toBeTruthy();
    expect(within(first).getByRole('link', { name: /See the marked paper for question 2\(a\)/ }).getAttribute('href')).toBe('/jobs/partial');
  });

  it('the topic filter row is the one horizontal scroller and filters the cards', () => {
    mount(all);
    const scrollers = document.querySelectorAll('[data-scroll-x]');
    expect(scrollers).toHaveLength(1);
    const row = within(scrollers[0] as HTMLElement);
    fireEvent.click(row.getByRole('button', { name: /Moments \(1\)/ }));
    expect(screen.getAllByTestId('mistake')).toHaveLength(1);
    expect(row.getByRole('button', { name: /Moments/ }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(row.getByRole('button', { name: 'All topics' }));
    expect(screen.getAllByTestId('mistake')).toHaveLength(5);
  });

  it('cause filter and the no-match state, with a way back', () => {
    mount(all);
    fireEvent.click(within(screen.getByRole('group', { name: 'Filter by cause' })).getByRole('button', { name: 'Time' }));
    expect(screen.getAllByTestId('mistake')).toHaveLength(1);
    fireEvent.click(within(document.querySelector('[data-scroll-x]') as HTMLElement).getByRole('button', { name: /Moments/ }));
    expect(screen.getByTestId('notebook-nomatch')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(screen.getAllByTestId('mistake')).toHaveLength(5);
  });

  it('retry offers the writing pad first, then a photo, then typing', () => {
    mount(all);
    fireEvent.click(screen.getByRole('button', { name: 'Retry question 2(a)' }));
    const sheet = screen.getByTestId('retry-sheet');
    expect(within(sheet).getByTestId('retry-pad')).toBeTruthy();
    expect(within(sheet).queryByLabelText('Type your working here')).toBeNull();
    fireEvent.click(within(sheet).getByRole('radio', { name: 'Take a photo' }));
    expect(within(sheet).getByTestId('retry-photo')).toBeTruthy();
    fireEvent.click(within(sheet).getByRole('radio', { name: 'Type' }));
    expect(within(sheet).getByLabelText('Type your working here')).toBeTruthy();
  });

  it('retry: opens a sheet with the question, "I can do it now" fixes it, the meter moves and it persists', async () => {
    mount(all);
    const meter = screen.getByTestId('recovered-meter');
    expect(meter.getAttribute('aria-valuenow')).toBe('0');
    fireEvent.click(screen.getByRole('button', { name: 'Retry question 2(a)' }));
    const sheet = screen.getByTestId('retry-sheet');
    expect(within(sheet).getByText(/Your attempt is not saved or marked/)).toBeTruthy();
    fireEvent.click(within(sheet).getByRole('button', { name: 'I can do it now' }));
    await waitFor(() => expect(screen.queryByTestId('retry-sheet')).toBeNull());
    expect(screen.getByTestId('recovered-meter').getAttribute('aria-valuenow')).toBe('3');
    expect(screen.getByTestId('recovered-meter').getAttribute('aria-valuetext')).toBe('3 of 16 marks recovered');
    expect(JSON.parse(localStorage.getItem(FIXED_KEY) as string)).toEqual(['m1']);
    // it left the "to fix" list; "Fixed" shows it with a tick and an undo
    expect(screen.getAllByTestId('mistake')).toHaveLength(4);
    fireEvent.click(screen.getByRole('radio', { name: /Fixed 1/ }));
    const card = screen.getByTestId('mistake');
    expect(within(card).getByText('Fixed')).toBeTruthy();
    expect(card.querySelector('[data-glyph="tick"]')).toBeTruthy();
    fireEvent.click(within(card).getByRole('button', { name: /Mark question 2\(a\) as not fixed/ }));
    expect(screen.getByTestId('recovered-meter').getAttribute('aria-valuenow')).toBe('0');
  });

  it('"Not yet" closes the retry sheet without changing anything', () => {
    mount(all);
    fireEvent.click(screen.getByRole('button', { name: 'Retry question 2(b)' }));
    fireEvent.click(screen.getByRole('button', { name: 'Not yet' }));
    expect(screen.queryByTestId('retry-sheet')).toBeNull();
    expect(localStorage.getItem(FIXED_KEY)).toBeNull();
  });

  it('all fixed: a calm positive state instead of an empty list', () => {
    localStorage.setItem(FIXED_KEY, JSON.stringify(all.map((m) => m.id)));
    mount(all);
    expect(screen.getByTestId('notebook-all-fixed')).toBeTruthy();
    expect(screen.getByText('Every mistake is fixed')).toBeTruthy();
    expect(screen.getByTestId('recovered-meter').getAttribute('aria-valuenow')).toBe('16');
  });

  it('empty: explains how entries get here and links to marking', () => {
    mount([]);
    expect(screen.getByTestId('notebook-empty')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Mark a paper' }).getAttribute('href')).toBe('/start');
    expect(screen.queryByTestId('recovered-meter')).toBeNull();
  });

  it('delete asks first, removes the entry and tells the parent', async () => {
    remove.mockResolvedValue(undefined);
    const setData = mount(all);
    fireEvent.click(screen.getByRole('button', { name: 'Delete notebook entry for question 2(a)' }));
    expect(remove).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Yes, delete' }));
    await waitFor(() => expect(remove).toHaveBeenCalledWith('m1'));
    expect(setData).toHaveBeenCalledWith(all.filter((m) => m.id !== 'm1'));
  });

  it('a failed delete says so and keeps the entry', async () => {
    remove.mockRejectedValue(new Error('Something went wrong on our end.'));
    const setData = mount(all);
    fireEvent.click(screen.getByRole('button', { name: 'Delete notebook entry for question 2(a)' }));
    fireEvent.click(screen.getByRole('button', { name: 'Yes, delete' }));
    expect(await screen.findByText('Something went wrong on our end.')).toBeTruthy();
    expect(setData).not.toHaveBeenCalled();
  });
});
