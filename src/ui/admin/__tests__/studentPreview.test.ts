import { describe, expect, it } from 'vitest';
import { toPaperQuestion } from '../StudentPreview';

describe('toPaperQuestion', () => {
  it('keeps what a student sees and turns empty values into absent ones', () => {
    const q = toPaperQuestion({
      id: 7, number: '3', partLabel: 'b(ii)', label: '3(b)(ii)', text: 'Full', maxMarks: 4, hasDiagram: false,
      imageUrl: null, stem: 'Stem', partText: 'Part', showsFigure: true, answerIsDrawing: null,
    });
    expect(q.id).toBe('7');
    expect(q.label).toBe('3(b)(ii)');
    expect(q.imageUrl).toBeUndefined();
    expect(q.answerIsDrawing).toBeUndefined();
    expect(q.partText).toBe('Part');
    expect(q.maxMarks).toBe(4);
  });
});
