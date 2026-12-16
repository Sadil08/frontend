// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/ui/v2';
import { adminService } from '@/services/adminService';
import { extractBatch } from '@/services/batchExtractionService';
import { PaperEditorScreen } from '../paperEditor';
import { PapersScreen } from '../papers';
import { BatchImportScreen } from '../batchImport';

vi.mock('@/services/adminService', () => ({
  adminService: {
    getPaper: vi.fn(), getLessons: vi.fn(), getSubjects: vi.fn(), getBundles: vi.fn(), getPapers: vi.fn(), getSystemStats: vi.fn(),
    createPaper: vi.fn(), updatePaper: vi.fn(), deletePaper: vi.fn(), addQuestion: vi.fn(), updateQuestion: vi.fn(), deleteQuestion: vi.fn(), importFromPdf: vi.fn(),
  },
}));
vi.mock('@/services/batchExtractionService', () => ({ extractBatch: vi.fn() }));
vi.mock('@/utils/imageCompressor', () => ({ compressImage: vi.fn(async (f: File) => ({ file: f })), COMPRESSION_PRESETS: { ANSWER: {} } }));
const api = vi.mocked(adminService);
const show = (ui: React.ReactElement) => render(<ToastProvider>{ui}</ToastProvider>);
const dialog = () => screen.getByRole('dialog');
const png = () => new File(['x'], 'q.png', { type: 'image/png' });
const pdf = () => new File(['x'], 'p.pdf', { type: 'application/pdf' });
const Q = { id: 5, paperId: 1, text: 'Old', type: 'ESSAY', marks: 4, correctAnswerText: 'Ans', options: [] };
const PAPER = { id: 1, name: 'P', description: 'd', type: 'MIXED', totalMarks: 10, totalAttempts: 0, averageScore: 0, maxFreeAttempts: 3, bundleIds: [], questions: [Q] };

beforeEach(() => {
  vi.clearAllMocks();
  api.getPaper.mockResolvedValue(PAPER as never);
  api.getLessons.mockResolvedValue([]);
  api.getSubjects.mockResolvedValue([]);
  api.getBundles.mockResolvedValue([{ id: 2, name: 'B' }] as never);
  api.addQuestion.mockResolvedValue({ id: 9 } as never);
  api.updateQuestion.mockResolvedValue(undefined);
});
afterEach(cleanup);

describe('paper editor', () => {
  it('derives the correct answer of a multiple choice question from the ticked option', async () => {
    show(<PaperEditorScreen paperId={1} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Add question' }));
    await userEvent.type(within(dialog()).getByLabelText('Question text'), '2+2?');
    await userEvent.selectOptions(within(dialog()).getByLabelText('Type'), 'MCQ');
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Add option' }));
    await userEvent.type(within(dialog()).getByLabelText('Option A'), '4');
    await userEvent.click(within(dialog()).getByRole('checkbox', { name: /Correct/ }));
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Add question' }));
    expect(api.addQuestion).toHaveBeenCalledWith(1, expect.objectContaining({ correctAnswerText: '4', marks: 1, options: [{ id: undefined, text: '4', isCorrect: true }] }));
  });

  it('reads both queued pictures of a saved question into one update', async () => {
    vi.mocked(extractBatch).mockResolvedValue({
      results: [
        { id: 'e|5:question', extractedText: 'New text', imageUrl: 'q' },
        { id: 'e|5:modelAnswer', extractedText: 'New answer', imageUrl: 'm' },
      ],
      totalProcessed: 2,
    });
    show(<PaperEditorScreen paperId={1} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Edit question 1' }));
    await userEvent.upload(within(dialog()).getByLabelText('Question picture'), png());
    await userEvent.click(await within(dialog()).findByRole('button', { name: 'Add to batch' }));
    await userEvent.upload(within(dialog()).getByLabelText('Model answer picture'), png());
    await userEvent.click(await within(dialog()).findByRole('button', { name: 'Add to batch' }));
    expect(within(dialog()).getAllByText(/^Queued/)).toHaveLength(2);
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Update question' }));
    api.updateQuestion.mockClear();
    await userEvent.click(await screen.findByRole('button', { name: /Process batch/ }));
    await waitFor(() => expect(api.updateQuestion).toHaveBeenCalledTimes(1));
    expect(api.updateQuestion).toHaveBeenCalledWith(1, 5, expect.objectContaining({ text: 'New text', imageUrl: 'q', correctAnswerText: 'New answer', modelAnswerImageUrl: 'm' }));
  });

  it('does not save an imported question twice when saving fails part way', async () => {
    api.importFromPdf.mockResolvedValue({
      questions: [1, 2].map((n) => ({ questionNumber: n, text: `T${n}`, type: 'ESSAY', marks: 2, options: null, modelAnswer: 'a', startPage: 1, endPage: 1 })),
      totalQuestions: 2,
      paperTitle: null,
      questionImages: ['one', 'two'],
    });
    api.addQuestion.mockResolvedValueOnce({ id: 9 } as never).mockRejectedValueOnce(new Error('Server busy'));
    show(<PaperEditorScreen paperId={1} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Import from PDF' }));
    await userEvent.upload(screen.getByLabelText('Question paper PDF'), pdf());
    await userEvent.click(screen.getByRole('button', { name: 'Read with AI' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Save all 2 questions' }));
    expect(await screen.findByText(/Server busy 1 not saved yet/)).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Save all 1 questions' }));
    expect(api.addQuestion.mock.calls.map((c) => [c[1].text, c[1].imageUrl])).toEqual([['T1', 'one'], ['T2', 'two'], ['T2', 'two']]);
  });
});

describe('papers list and batch import', () => {
  it('keeps the bundles when editing a paper', async () => {
    api.getPapers.mockResolvedValue({ content: [{ ...PAPER, bundleIds: [2] }], totalElements: 1 } as never);
    api.getSystemStats.mockResolvedValue({} as never);
    api.updatePaper.mockResolvedValue(undefined as never);
    show(<PapersScreen />);
    await userEvent.click(await screen.findByRole('button', { name: 'Edit P' }));
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Save changes' }));
    expect(api.updatePaper).toHaveBeenCalledWith(1, expect.objectContaining({ bundleIds: [2], totalMarks: 10, type: 'MIXED' }));
  });

  it('turns a pair of PDFs into a paper with its questions', async () => {
    api.importFromPdf.mockResolvedValue({ questions: [{ questionNumber: 1, text: 'T', type: 'ESSAY', marks: null, options: null, modelAnswer: null, startPage: 1, endPage: 1 }], totalQuestions: 1, paperTitle: 'Mock', questionImages: ['img'] });
    api.createPaper.mockResolvedValue({ id: 3 } as never);
    show(<BatchImportScreen />);
    await userEvent.upload(screen.getByLabelText('Question paper'), pdf());
    await userEvent.click(screen.getByRole('button', { name: 'Start import (1)' }));
    expect(await screen.findByText('Mock: 1 questions saved (ID 3)')).toBeTruthy();
    expect(api.addQuestion).toHaveBeenCalledWith(3, expect.objectContaining({ marks: 5, hideQuestionText: true, imageUrl: 'img' }));
  });
});
