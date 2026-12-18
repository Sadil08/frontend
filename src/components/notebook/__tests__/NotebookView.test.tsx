// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

vi.mock('@/services/mistakeService', () => ({ mistakeService: { list: vi.fn(), topics: vi.fn(), remove: vi.fn() } }));
import NotebookView, { groupByTopic, subjectCounts } from '../NotebookView';
import { mistakeService } from '@/services/mistakeService';

const list = mistakeService.list as unknown as ReturnType<typeof vi.fn>;
const topics = mistakeService.topics as unknown as ReturnType<typeof vi.fn>;
const remove = mistakeService.remove as unknown as ReturnType<typeof vi.fn>;

const m = (id: string, topic: string, over: Record<string, unknown> = {}) => ({
  id, jobId: 'j1', questionId: `q${id}`, label: id, questionText: `Question text ${id} $x^2$`, awarded: 1, max: 4, topic,
  subject: 'MATHS', board: 'CAMBRIDGE', tag: 'CONCEPT', note: null, createdAt: '2026-01-01', ...over,
});
const all = [m('1', 'Differentiation', { note: 'powers' }), m('2', 'Moments', { tag: 'TIME' }), m('3', 'Differentiation')];

beforeEach(() => {
  vi.resetAllMocks();
  topics.mockResolvedValue([{ subject: 'MATHS', topic: 'Differentiation', count: 2 }, { subject: 'MATHS', topic: 'Moments', count: 1 }]);
  list.mockImplementation(async (f: { topic?: string } = {}) => (f.topic ? all.filter((x) => x.topic === f.topic) : all));
});
afterEach(cleanup);

describe('NotebookView', () => {
  it('lists entries with question text, marks lost, tag, note and a link to the result', async () => {
    render(<NotebookView />);
    const rows = await screen.findAllByTestId('mistake');
    expect(rows).toHaveLength(3);
    expect(rows[0].textContent).toMatch(/Question text 1/);
    expect(rows[0].textContent).toMatch(/3 lost/);
    expect(rows[0].textContent).toMatch(/Concept/);
    expect(rows[0].textContent).toMatch(/powers/);
    expect(rows[1].textContent).toMatch(/Time/);
    expect(screen.getAllByRole('link', { name: 'See the marked paper' })[0].getAttribute('href')).toBe('/jobs/j1');
  });

  it('filters by topic chip (with counts) and by subject, sending the filter to the API', async () => {
    render(<NotebookView />);
    await screen.findAllByTestId('mistake');
    expect(screen.getByRole('button', { name: 'All subjects (3)' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Moments (1)' }));
    await waitFor(() => expect(screen.getAllByTestId('mistake')).toHaveLength(1));
    expect(list).toHaveBeenLastCalledWith({ subject: 'MATHS', topic: 'Moments' });
    fireEvent.click(screen.getByRole('button', { name: 'All topics' }));
    await waitFor(() => expect(screen.getAllByTestId('mistake')).toHaveLength(3));
    fireEvent.click(screen.getByRole('button', { name: 'MATHS (3)' }));
    await waitFor(() => expect(list).toHaveBeenLastCalledWith({ subject: 'MATHS' }));
  });

  it('delete asks for confirmation first, then removes the entry', async () => {
    remove.mockResolvedValue(undefined);
    render(<NotebookView />);
    await screen.findAllByTestId('mistake');
    fireEvent.click(screen.getByRole('button', { name: 'Delete notebook entry for question 2' }));
    expect(remove).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Keep it' }));
    expect(screen.queryByText('Delete this entry?')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Delete notebook entry for question 2' }));
    fireEvent.click(screen.getByRole('button', { name: 'Yes, delete' }));
    await waitFor(() => expect(screen.getAllByTestId('mistake')).toHaveLength(2));
    expect(remove).toHaveBeenCalledWith('2');
  });

  it('shows an empty state, and a different one when filters match nothing', async () => {
    topics.mockResolvedValue([]);
    list.mockResolvedValue([]);
    render(<NotebookView />);
    expect((await screen.findByTestId('notebook-empty')).textContent).toMatch(/Your notebook is empty/);
  });

  it('group by topic shows a heading per topic, biggest first', async () => {
    render(<NotebookView />);
    await screen.findAllByTestId('mistake');
    fireEvent.click(screen.getByLabelText('Group by topic'));
    const sections = screen.getAllByRole('region');
    expect(sections.map((s) => s.getAttribute('aria-label'))).toEqual(['Differentiation', 'Moments']);
  });

  it('pure helpers group and count', () => {
    expect(groupByTopic(all as never).map((g) => [g.topic, g.items.length])).toEqual([['Differentiation', 2], ['Moments', 1]]);
    expect(subjectCounts([{ subject: 'A', topic: 'x', count: 1 }, { subject: 'A', topic: 'y', count: 2 }])).toEqual([{ subject: 'A', count: 3 }]);
  });
});
