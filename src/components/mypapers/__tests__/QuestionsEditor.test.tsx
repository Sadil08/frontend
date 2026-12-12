// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import QuestionsEditor, { validateQuestions } from '../QuestionsEditor';

afterEach(cleanup);
const initial = [
  { id: 'a', number: '1', partLabel: '', text: 'Differentiate x^2', maxMarks: 3, orderIndex: 0 },
  { id: 'b', number: '2', partLabel: 'a', text: 'Solve 2x=4', maxMarks: 2, orderIndex: 1 },
];

describe('QuestionsEditor', () => {
  it('shows every question with labelled fields and a running total', () => {
    render(<QuestionsEditor initial={initial} onSave={vi.fn()} />);
    expect((screen.getByLabelText('Question text, row 2') as HTMLTextAreaElement).value).toBe('Solve 2x=4');
    expect((screen.getByLabelText('Marks, row 1') as HTMLInputElement).value).toBe('3');
    expect(screen.getByTestId('total-marks').textContent).toContain('5 marks');
  });

  it('saves the corrected full list (edited text, added row, removed row)', async () => {
    const onSave = vi.fn(async () => {});
    render(<QuestionsEditor initial={initial} onSave={onSave} />);
    fireEvent.change(screen.getByLabelText('Question text, row 1'), { target: { value: 'Differentiate x^3' } });
    fireEvent.change(screen.getByLabelText('Marks, row 1'), { target: { value: '4' } });
    fireEvent.click(screen.getByRole('button', { name: /Remove row 2/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Add a question' }));
    fireEvent.change(screen.getByLabelText('Question number, row 2'), { target: { value: ' 3 ' } });
    fireEvent.change(screen.getByLabelText('Question text, row 2'), { target: { value: 'Prove it' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save questions' }));
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(onSave).toHaveBeenCalledWith([
      { id: 'a', number: '1', partLabel: '', text: 'Differentiate x^3', maxMarks: 4, orderIndex: 0 },
      { number: '3', partLabel: '', text: 'Prove it', maxMarks: 1, orderIndex: 1 },
    ]);
    expect((await screen.findByRole('status')).textContent).toMatch(/saved/);
  });

  it('refuses to save invalid rows and says why', async () => {
    const onSave = vi.fn();
    render(<QuestionsEditor initial={initial} onSave={onSave} />);
    fireEvent.change(screen.getByLabelText('Question text, row 1'), { target: { value: '   ' } });
    fireEvent.change(screen.getByLabelText('Marks, row 2'), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save questions' }));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toMatch(/Row 1: the question text is empty/);
    expect(alert.textContent).toMatch(/Row 2: marks must be a whole number/);
    expect(onSave).not.toHaveBeenCalled();
  });

  it('shows a save failure (e.g. conflict) without losing edits', async () => {
    const onSave = vi.fn().mockRejectedValue(new Error('This changed somewhere else.'));
    render(<QuestionsEditor initial={initial} onSave={onSave} />);
    fireEvent.change(screen.getByLabelText('Question text, row 1'), { target: { value: 'kept' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save questions' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/changed somewhere else/);
    expect((screen.getByLabelText('Question text, row 1') as HTMLTextAreaElement).value).toBe('kept');
  });

  it('validateQuestions rejects an empty list', () => {
    expect(validateQuestions([])).toEqual(['Add at least one question.']);
  });
});
