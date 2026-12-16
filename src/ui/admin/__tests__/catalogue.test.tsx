// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/ui/v2';
import { adminService } from '@/services/adminService';
import { ApiError } from '@/services/apiErrors';
import { ExamTypesScreen, LessonsScreen, SubjectsScreen } from '../catalogue';

vi.mock('@/services/adminService', () => ({
  adminService: {
    getExamTypes: vi.fn(), createExamType: vi.fn(), updateExamType: vi.fn(), deleteExamType: vi.fn(),
    getSubjects: vi.fn(), createSubject: vi.fn(), updateSubject: vi.fn(), deleteSubject: vi.fn(),
    getLessons: vi.fn(), createLesson: vi.fn(), updateLesson: vi.fn(), deleteLesson: vi.fn(),
  },
}));
const api = vi.mocked(adminService);
const show = (ui: React.ReactElement) => render(<ToastProvider>{ui}</ToastProvider>);
const dialog = () => screen.getByRole('dialog');

beforeEach(() => {
  vi.clearAllMocks();
  api.getExamTypes.mockResolvedValue([{ id: 1, name: 'Edexcel', description: 'UK board' }]);
  api.getSubjects.mockResolvedValue([{ id: 5, name: 'Maths', description: '' }]);
  api.getLessons.mockResolvedValue([{ id: 9, name: 'Algebra', description: '', subjectId: 5 }, { id: 10, name: 'Cells', description: '', subjectId: 6 }]);
});
afterEach(cleanup);

describe('exam types', () => {
  it('adds one, refusing an empty name, and reloads', async () => {
    api.createExamType.mockResolvedValue({});
    show(<ExamTypesScreen />);
    await screen.findByText('Edexcel');
    await userEvent.click(screen.getByRole('button', { name: 'Add exam type' }));
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Create exam type' }));
    expect(api.createExamType).not.toHaveBeenCalled();
    expect(within(dialog()).getByText('Give the exam type a name')).toBeTruthy();
    await userEvent.type(within(dialog()).getByLabelText('Name'), ' Cambridge ');
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Create exam type' }));
    expect(api.createExamType).toHaveBeenCalledWith({ name: 'Cambridge', description: '' });
    await waitFor(() => expect(api.getExamTypes).toHaveBeenCalledTimes(2));
  });

  it('deletes only after a confirmation, and shows why the server refused', async () => {
    api.deleteExamType.mockRejectedValueOnce(new ApiError('It is in use')).mockResolvedValue(undefined);
    show(<ExamTypesScreen />);
    await userEvent.click(await screen.findByRole('button', { name: 'Delete Edexcel' }));
    expect(api.deleteExamType).not.toHaveBeenCalled();
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Delete exam type' }));
    expect(await within(dialog()).findByText('It is in use')).toBeTruthy();
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Delete exam type' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(api.deleteExamType).toHaveBeenCalledWith(1);
  });
});

describe('subjects and lessons', () => {
  it('manages only the lessons of the chosen subject, saving them under it', async () => {
    api.createLesson.mockResolvedValue({} as never);
    show(<SubjectsScreen />);
    await userEvent.click(await screen.findByRole('button', { name: 'Lessons of Maths' }));
    await screen.findByText('Algebra');
    expect(screen.queryByText('Cells')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Add lesson' }));
    await userEvent.type(within(dialog()).getByLabelText('Name'), 'Vectors');
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Create lesson' }));
    expect(api.createLesson).toHaveBeenCalledWith({ name: 'Vectors', description: '', subjectId: 5 });
  });

  it('asks for a subject on the lessons page and keeps it when editing', async () => {
    api.updateLesson.mockResolvedValue({} as never);
    show(<LessonsScreen />);
    await userEvent.click(await screen.findByRole('button', { name: 'Add lesson' }));
    await userEvent.type(within(dialog()).getByLabelText('Name'), 'Vectors');
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Create lesson' }));
    expect(within(dialog()).getByText('Choose a subject', { selector: '[role=alert]' })).toBeTruthy();
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Close' }));
    await userEvent.click(screen.getByRole('button', { name: 'Edit Algebra' }));
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Save changes' }));
    expect(api.updateLesson).toHaveBeenCalledWith(9, { name: 'Algebra', description: '', subjectId: 5 });
  });
});
