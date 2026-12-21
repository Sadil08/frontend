// @vitest-environment jsdom
import { render, screen, waitFor, fireEvent, cleanup } from '@testing-library/react';
import { vi, test, expect, beforeEach, afterEach } from 'vitest';

const { members, candidates, add, remove } = vi.hoisted(() => ({ members: vi.fn(), candidates: vi.fn(), add: vi.fn(), remove: vi.fn() }));
vi.mock('@/services/adminBundlePapersService', () => ({
  adminBundlePapersService: { members: (...a: unknown[]) => members(...a), candidates: (...a: unknown[]) => candidates(...a), add: (...a: unknown[]) => add(...a), remove: (...a: unknown[]) => remove(...a) },
}));
vi.mock('@/services/adminService', () => ({ adminService: { getSubjects: () => Promise.resolve([{ id: 3, name: 'Maths', description: '' }]), getExamTypes: () => Promise.resolve([{ id: 9, name: 'A Level' }]) } }));

import BundlePapers from '../BundlePapers';

const row = (id: number, name: string) => ({ id, name, type: 'ESSAY', subjectId: 3, subjectName: 'Maths', totalMarks: 50 });
const page = (rows: ReturnType<typeof row>[], total = rows.length) => ({ content: rows, totalElements: total, totalPages: Math.ceil(total / 10), number: 0, size: 10 });

afterEach(cleanup);
beforeEach(() => {
  vi.clearAllMocks();
  members.mockResolvedValue(page([row(1, 'In paper')]));
  candidates.mockResolvedValue(page([row(7, 'Candidate A'), row(8, 'Candidate B')], 25));
  add.mockResolvedValue({ added: 2 });
  remove.mockResolvedValue(undefined);
});

test('selection survives paging and is added in one call', async () => {
  render(<BundlePapers bundleId={4} />);
  fireEvent.click(await screen.findByLabelText(/Select.*Candidate A/));
  fireEvent.click(screen.getByLabelText(/Select.*Candidate B/));
  fireEvent.click(screen.getAllByRole('button', { name: 'Next' })[1]);
  await waitFor(() => expect(candidates).toHaveBeenLastCalledWith(4, expect.objectContaining({ page: 1 })));
  fireEvent.click(screen.getByRole('button', { name: /Add 2 selected papers/ }));
  await waitFor(() => expect(add).toHaveBeenCalledWith(4, [7, 8]));
  expect(await screen.findByText('2 papers added.')).toBeTruthy();
});

test('a filter goes to the server from the first page', async () => {
  render(<BundlePapers bundleId={4} />);
  await screen.findAllByText('Candidate A');
  fireEvent.change(screen.getAllByLabelText('Subject')[1], { target: { value: '3' } });
  await waitFor(() => expect(candidates).toHaveBeenLastCalledWith(4, expect.objectContaining({ subjectId: '3', page: 0 })));
});

test('the exam filter goes to the server', async () => {
  render(<BundlePapers bundleId={4} />);
  fireEvent.change(await screen.findByLabelText('Exam'), { target: { value: '9' } });
  await waitFor(() => expect(candidates).toHaveBeenLastCalledWith(4, expect.objectContaining({ examTypeId: '9', page: 0 })));
});

test('a paper can be taken out', async () => {
  render(<BundlePapers bundleId={4} />);
  fireEvent.click(await screen.findByRole('button', { name: /Take In paper out of the bundle/ }));
  await waitFor(() => expect(remove).toHaveBeenCalledWith(4, 1));
});
