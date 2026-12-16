// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/ui/v2';
import { schoolClassService, enrolmentReviewService, schoolTeacherService, schoolInviteService, schoolStudentService } from '@/services/schoolService';
import { schoolPaperService, attemptReviewService } from '@/services/schoolPaperService';
import ClassManager from '../ClassManager';
import PaperDetail from '../PaperDetail';
import TeachersPage from '@/app/school/teachers/page';

vi.mock('@/services/schoolService', () => ({
  schoolClassService: { list: vi.fn(), get: vi.fn(), create: vi.fn(), assignTeacher: vi.fn(), removeTeacher: vi.fn(), newCode: vi.fn() },
  enrolmentReviewService: { list: vi.fn(), accept: vi.fn(), reject: vi.fn(), directEnrol: vi.fn(), invitations: vi.fn(), cancelInvitation: vi.fn() },
  schoolStudentService: { remove: vi.fn() },
  schoolInviteService: { list: vi.fn(), create: vi.fn(), resend: vi.fn(), revoke: vi.fn() },
  schoolTeacherService: { list: vi.fn(), remove: vi.fn() },
}));
vi.mock('@/services/schoolPaperService', () => ({
  schoolPaperService: { get: vi.fn(), questions: vi.fn(), addQuestion: vi.fn(), updateQuestion: vi.fn(), deleteQuestion: vi.fn(), extract: vi.fn(), approve: vi.fn(), assign: vi.fn(), releaseResults: vi.fn(), update: vi.fn() },
  attemptReviewService: { forPaper: vi.fn(), answers: vi.fn(), history: vi.fn(), override: vi.fn(), retryAiMarking: vi.fn() },
}));
const classes = vi.mocked(schoolClassService);
const enrol = vi.mocked(enrolmentReviewService);
const papers = vi.mocked(schoolPaperService);
const attempts = vi.mocked(attemptReviewService);
const show = (ui: React.ReactElement) => render(<ToastProvider>{ui}</ToastProvider>);
const dialog = () => screen.getByRole('dialog');

const PAPER = { id: 3, schoolId: 1, classId: null, name: 'Mid-term', type: 'MIXED' as const, status: 'DRAFT' as const, resultsReleased: false };

beforeEach(() => {
  vi.clearAllMocks();
  enrol.invitations.mockResolvedValue([]);
  vi.mocked(schoolTeacherService.list).mockResolvedValue([]);
  classes.get.mockResolvedValue({ id: 2, schoolId: 1, teacherId: null, teacherIds: [7], name: 'G10', classCode: 'ABC123' });
  classes.list.mockResolvedValue([{ id: 2, schoolId: 1, teacherId: null, teacherIds: [], name: 'G10', classCode: 'ABC123' }]);
  enrol.list.mockResolvedValue([{ id: 4, classId: 2, studentId: 9, studentName: 'Sam', status: 'PENDING' }]);
  vi.mocked(schoolTeacherService.list).mockResolvedValue([{ id: 7, name: 'Kim', email: 'kim@s.test', role: 'TEACHER' }]);
  papers.get.mockResolvedValue(PAPER);
  papers.questions.mockResolvedValue([]);
  attempts.history.mockResolvedValue([]);
});
afterEach(cleanup);

describe('class management', () => {
  it('says an invitation was sent, lists those waiting and lets staff take one back', async () => {
    enrol.list.mockResolvedValue([]);
    enrol.invitations.mockResolvedValue([{ id: 9, email: 'new@s.test', sentAt: '2026-12-16T10:00:00' }]);
    enrol.directEnrol.mockResolvedValue({ result: 'INVITED', email: 'ann@s.test' });
    enrol.cancelInvitation.mockResolvedValue(undefined);
    show(<ClassManager classId={2} canManageTeachers={false} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel invitation to new@s.test' }));
    expect(enrol.cancelInvitation).toHaveBeenCalledWith(2, 9);
    await userEvent.click(screen.getByRole('button', { name: 'Add student' }));
    await userEvent.type(screen.getByLabelText('Student email'), 'ann@s.test');
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Add' }));
    expect(await screen.findByText('Invitation sent')).toBeTruthy();
  });

  it('lets only the school admin remove a student, after confirming', async () => {
    enrol.list.mockResolvedValue([{ id: 4, classId: 2, studentId: 33, studentName: 'Sam', status: 'ACTIVE' }]);
    vi.mocked(schoolStudentService.remove).mockResolvedValue(undefined);
    show(<ClassManager classId={2} canManageTeachers={false} />);
    await screen.findByText('Sam');
    expect(screen.queryByRole('button', { name: 'Remove Sam from school' })).toBeNull();
    cleanup();
    show(<ClassManager classId={2} canManageTeachers />);
    await userEvent.click(await screen.findByRole('button', { name: 'Remove Sam from school' }));
    expect(schoolStudentService.remove).not.toHaveBeenCalled();
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Remove from school' }));
    expect(schoolStudentService.remove).toHaveBeenCalledWith(33);
  });

  it('accepts a join request and removes a teacher only after confirming', async () => {
    enrol.accept.mockResolvedValue({} as never);
    classes.removeTeacher.mockResolvedValue({} as never);
    show(<ClassManager classId={2} canManageTeachers />);
    await userEvent.click(await screen.findByRole('button', { name: 'Accept Sam' }));
    expect(enrol.accept).toHaveBeenCalledWith(2, 4);
    await userEvent.click(await screen.findByRole('button', { name: 'Remove Kim (kim@s.test)' }));
    expect(classes.removeTeacher).not.toHaveBeenCalled();
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Remove teacher' }));
    expect(classes.removeTeacher).toHaveBeenCalledWith(2, 7);
  });

  it('replaces the join code only after confirming', async () => {
    classes.newCode.mockResolvedValue({} as never);
    show(<ClassManager classId={2} canManageTeachers={false} />);
    await userEvent.click(await screen.findByRole('button', { name: 'New join code' }));
    expect(classes.newCode).not.toHaveBeenCalled();
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Replace code' }));
    expect(classes.newCode).toHaveBeenCalledWith(2);
  });

  it('gives a teacher no roster controls', async () => {
    show(<ClassManager classId={2} canManageTeachers={false} />);
    await screen.findByText('Kim (kim@s.test)');
    expect(screen.queryByRole('button', { name: 'Assign teacher' })).toBeNull();
    expect(screen.queryByRole('button', { name: /Remove Kim/ })).toBeNull();
  });
});

describe('paper authoring', () => {
  it('adds an MCQ with exactly one correct option', async () => {
    papers.addQuestion.mockResolvedValue({} as never);
    show(<PaperDetail paperId={3} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Add question' }));
    await userEvent.selectOptions(within(dialog()).getByLabelText('Type'), 'MCQ');
    await userEvent.type(within(dialog()).getByLabelText('Question text'), '2+2?');
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Add' }));
    expect(within(dialog()).getByText('Every option needs text.')).toBeTruthy();
    await userEvent.type(within(dialog()).getByLabelText('Option A'), '3');
    await userEvent.type(within(dialog()).getByLabelText('Option B'), '4');
    await userEvent.click(within(dialog()).getByRole('radio', { name: 'Option B is correct' }));
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Add' }));
    expect(papers.addQuestion).toHaveBeenCalledWith(3, expect.objectContaining({ type: 'MCQ', marks: 10, options: [{ text: '3', correct: false }, { text: '4', correct: true }] }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('asks for a note before overriding a mark, and shows a flagged AI mark as unreliable', async () => {
    papers.get.mockResolvedValue({ ...PAPER, status: 'ASSIGNED' });
    papers.questions.mockResolvedValue([{ id: 1, text: 'Q', type: 'ESSAY', marks: 10 }]);
    attempts.forPaper.mockResolvedValue([{ id: 8, studentId: 9, studentName: 'Sam', schoolPaperId: 3, status: 'SUBMITTED', aiMark: 6, effectiveMark: 6, aiFlagged: true, aiMarkingStatus: 'COMPLETED' }]);
    attempts.answers.mockResolvedValue([{ questionId: 1, questionText: 'Q', answerText: 'my answer' }]);
    attempts.override.mockResolvedValue({} as never);
    show(<PaperDetail paperId={3} />);
    expect(await screen.findByText(/aimed at the AI marker/)).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Review Sam' }));
    await within(dialog()).findByText('my answer');
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Save override' }));
    expect(attempts.override).not.toHaveBeenCalled();
    await userEvent.type(within(dialog()).getByLabelText(/Why/), 'Method marks');
    await userEvent.clear(within(dialog()).getByLabelText('Mark (out of 10)'));
    await userEvent.type(within(dialog()).getByLabelText('Mark (out of 10)'), '8');
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Save override' }));
    expect(attempts.override).toHaveBeenCalledWith(8, 8, 'Method marks');
  });

  it('shows who changed a mark, and refuses a mark that is not a whole number in range', async () => {
    papers.get.mockResolvedValue({ ...PAPER, status: 'ASSIGNED' });
    papers.questions.mockResolvedValue([{ id: 1, text: 'Q', type: 'ESSAY', marks: 10 }]);
    attempts.forPaper.mockResolvedValue([{ id: 8, studentId: 9, studentName: 'Sam', schoolPaperId: 3, status: 'GRADED', aiMark: 6, effectiveMark: 7 }]);
    attempts.answers.mockResolvedValue([]);
    attempts.history.mockResolvedValue([{ oldMark: 6, newMark: 7, note: 'appeal', changedBy: 'Kim', changedAt: '2026-12-16T10:00:00' }]);
    show(<PaperDetail paperId={3} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Review Sam' }));
    expect(await within(dialog()).findByText('6 → 7')).toBeTruthy();
    expect(within(dialog()).getByText(/Kim/).textContent).toContain('appeal');
    await userEvent.type(within(dialog()).getByLabelText(/Why/), 'n');
    for (const bad of ['11', '-1', '7.5']) {
      await userEvent.clear(within(dialog()).getByLabelText('Mark (out of 10)'));
      await userEvent.type(within(dialog()).getByLabelText('Mark (out of 10)'), bad);
      await userEvent.click(within(dialog()).getByRole('button', { name: 'Save override' }));
      expect(within(dialog()).getByText('Enter a whole mark from 0 to 10')).toBeTruthy();
    }
    expect(attempts.override).not.toHaveBeenCalled();
  });

  it('refuses half an exam window', async () => {
    papers.get.mockResolvedValue({ ...PAPER, status: 'APPROVED' });
    show(<PaperDetail paperId={3} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Assign to class' }));
    await userEvent.selectOptions(within(dialog()).getByLabelText('Class'), '2');
    await userEvent.type(within(dialog()).getByLabelText('Exam window opens (optional)'), '2099-01-01T09:00');
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Assign' }));
    expect(within(dialog()).getByText(/both a start and an end/)).toBeTruthy();
    expect(papers.assign).not.toHaveBeenCalled();
  });
});

describe('teacher invites', () => {
  const INVITE = { id: 1, email: 't@s.test', role: 'TEACHER', status: 'PENDING', expiresAt: '2026-12-30T00:00:00' };

  it('says the link was emailed and never shows one', async () => {
    vi.mocked(schoolInviteService.list).mockResolvedValue([]);
    vi.mocked(schoolInviteService.create).mockResolvedValue(INVITE);
    const { container } = show(<TeachersPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Invite teacher' }));
    await userEvent.type(within(dialog()).getByLabelText('Teacher email'), 't@s.test');
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Send invite' }));
    expect(await screen.findByText('Invitation emailed')).toBeTruthy();
    expect(container.textContent).not.toMatch(/invite\/accept|Copy/);
  });

  it('can send a waiting invitation again or withdraw it', async () => {
    vi.mocked(schoolInviteService.list).mockResolvedValue([INVITE, { ...INVITE, id: 2, email: 'done@s.test', status: 'ACCEPTED' }]);
    vi.mocked(schoolInviteService.resend).mockResolvedValue(INVITE);
    vi.mocked(schoolInviteService.revoke).mockResolvedValue(undefined);
    show(<TeachersPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Send again to t@s.test' }));
    expect(schoolInviteService.resend).toHaveBeenCalledWith(1);
    await userEvent.click(screen.getByRole('button', { name: 'Withdraw invitation to t@s.test' }));
    expect(schoolInviteService.revoke).toHaveBeenCalledWith(1);
    expect(screen.queryByRole('button', { name: 'Send again to done@s.test' })).toBeNull();
  });
});

describe('teachers in the school', () => {
  it('removes a teacher only after confirming', async () => {
    vi.mocked(schoolInviteService.list).mockResolvedValue([]);
    vi.mocked(schoolTeacherService.list).mockResolvedValue([{ id: 7, name: 'Ms Perera', email: 'p@s.test', role: 'TEACHER' }]);
    vi.mocked(schoolTeacherService.remove).mockResolvedValue(undefined);
    show(<TeachersPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Remove Ms Perera' }));
    expect(schoolTeacherService.remove).not.toHaveBeenCalled();
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Remove teacher' }));
    await waitFor(() => expect(schoolTeacherService.remove).toHaveBeenCalledWith(7));
  });
});
