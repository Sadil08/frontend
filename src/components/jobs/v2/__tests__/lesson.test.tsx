// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ToastProvider } from '@/ui/v2';

const push = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
vi.mock('@/services/mistakeService', () => ({ mistakeService: { create: vi.fn() } }));
vi.mock('@/services/noteService', () => ({ noteService: { create: vi.fn(), list: vi.fn().mockResolvedValue([]), get: vi.fn() } }));
import { noteService } from '@/services/noteService';
import { lessonText, noteBlocks } from '../NoteFromQuestion';
import WhyPanel from '../WhyPanel';
import { hasMaths, TextPart } from '@/components/notes/NoteEditor';
import type { QuestionResult } from '@/types/marking';

afterEach(cleanup);

const base: QuestionResult = {
  questionId: '1',
  label: '1(a)',
  awarded: 1,
  max: 2,
  reasons: ['M1 earned: used the power rule', 'A1 lost: sign slip in the constant'],
  schemeLines: ['M1 for 3x^2', 'A1 for -9'],
  flags: [],
};

function show(q: QuestionResult, paperId?: number) {
  render(
    <ToastProvider>
      <WhyPanel q={q} jobId="j1" saved={false} onSaved={() => undefined} headingId="h" paperId={paperId} />
    </ToastProvider>,
  );
}

describe('lesson on a lost mark', () => {
  it('shows what went wrong, how to do it and the rule to remember', () => {
    show({
      ...base,
      lesson: {
        steps: [{ reason: 1, wrong: 'You wrote $+9$ instead of $-9$.', fix: 'Subtract: $3x^2-9$.' }],
        remember: 'Check every sign.',
      },
    });
    const lesson = screen.getByTestId('lesson');
    expect(lesson.textContent).toContain('What went wrong');
    expect(lesson.textContent).toContain('How to do it');
    expect(lesson.textContent).toContain('sign slip');
    expect(screen.getByTestId('remember').textContent).toContain('Check every sign.');
    expect(lesson.querySelector('[data-math]')).toBeTruthy();
  });

  it('ignores a step that points at no real reason, and shows nothing without a lesson', () => {
    show({ ...base, lesson: { steps: [{ reason: 9, wrong: 'x', fix: 'y' }] } });
    expect(screen.queryByTestId('lesson')).toBeNull();
    cleanup();
    show(base);
    expect(screen.queryByTestId('lesson')).toBeNull();
  });

  it('"Work on it in a note" makes a note with the question, the lesson and an empty pad, then opens it', async () => {
    const create = noteService.create as unknown as ReturnType<typeof vi.fn>;
    create.mockResolvedValue({ id: 'n1' });
    show({ ...base, lesson: { steps: [{ reason: 1, wrong: 'Sign slip.', fix: 'Subtract 9.' }], remember: 'Check signs.' } }, 7);
    fireEvent.click(screen.getByTestId('note-from-question'));
    await waitFor(() => expect(push).toHaveBeenCalledWith('/notes/n1'));
    const [title, blocks] = create.mock.calls[0];
    expect(title).toBe('Question 1(a)');
    expect(blocks.map((b: { type: string }) => b.type)).toEqual(['QUESTION', 'TEXT', 'INK']);
    expect(blocks[0]).toMatchObject({ paperId: 7, questionId: 1 });
  });

  it('asks before making a second notepad for the same question, and can just open the first', async () => {
    const list = noteService.list as unknown as ReturnType<typeof vi.fn>;
    const get = noteService.get as unknown as ReturnType<typeof vi.fn>;
    const create = noteService.create as unknown as ReturnType<typeof vi.fn>;
    create.mockReset().mockResolvedValue({ id: 'n2' });
    push.mockReset();
    list.mockResolvedValue([{ id: 'old', title: 'Question 1(a)', updatedAt: '' }]);
    get.mockResolvedValue({ id: 'old', title: 'Question 1(a)', version: 1, updatedAt: '', blocks: [{ id: 'x', type: 'QUESTION', paperId: 7, questionId: 1 }] });
    show({ ...base }, 7);
    fireEvent.click(screen.getByTestId('note-from-question'));
    await screen.findByTestId('note-exists');
    expect(create).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('note-open-existing'));
    expect(push).toHaveBeenCalledWith('/notes/old');
    list.mockResolvedValue([]);
  });

  it('keeps the button away when the paper is not known, and the note text stays inside the limit', () => {
    show({ ...base });
    expect(screen.queryByTestId('note-from-question')).toBeNull();
    const text = lessonText({ ...base, lesson: { steps: [{ reason: 1, wrong: 'x'.repeat(700), fix: 'y'.repeat(700) }], remember: 'z'.repeat(300) } });
    expect(text.length).toBeLessThanOrEqual(9500);
    expect(noteBlocks(base, 3)).toHaveLength(3);
  });

  it('a note text with maths in it gets a typeset preview, plain words do not', () => {
    expect(hasMaths('Differentiate: $3x^2 - 9$')).toBe(true);
    expect(hasMaths('Check every sign before you move on.')).toBe(false);
  });

  it('a typed note part with maths shows typeset, not the source, until Edit text is pressed', () => {
    const onText = vi.fn();
    render(<TextPart text={'Use $\\frac{s}{\\sqrt{n}}$ here'} label="Typed note" placeholder="" onText={onText} />);
    expect(screen.queryByLabelText('Typed note')).toBeNull();
    expect(screen.getByTestId('text-preview').querySelector('[data-math]')).toBeTruthy();
    expect(screen.getByTestId('text-preview').querySelector('.katex-html')?.textContent ?? '').not.toContain('\\frac');
    fireEvent.click(screen.getByText('Edit text'));
    expect((screen.getByLabelText('Typed note') as HTMLTextAreaElement).value).toContain('\\frac');
  });

  it('plain or empty typed text opens as the box straight away', () => {
    render(<TextPart text="" label="Typed note" placeholder="" onText={() => undefined} />);
    expect(screen.getByLabelText('Typed note')).toBeTruthy();
  });
});
