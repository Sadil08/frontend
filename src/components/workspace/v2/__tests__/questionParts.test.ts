import { describe, expect, it } from 'vitest';
import { questionParts } from '../PaperPane';
import type { PaperQuestion } from '@/types/marking';

const base: PaperQuestion = { number: '4', partLabel: 'b', text: 'STEM\n\nDiagram: words\n\nPART', maxMarks: 2 };

describe('questionParts', () => {
  it('uses stem and part when they are known', () => {
    expect(questionParts({ ...base, stem: 'STEM', partText: 'PART' })).toEqual({ stem: 'STEM', part: 'PART' });
  });
  it('has no stem to show when the question has none', () => {
    expect(questionParts({ ...base, stem: null, partText: 'PART' })).toEqual({ stem: null, part: 'PART' });
  });
  it('falls back to the full text for older questions', () => {
    expect(questionParts(base)).toBeNull();
  });
  it('falls back to the full text (figure in words) when the figure picture is missing', () => {
    expect(questionParts({ ...base, stem: 'STEM', partText: 'PART', showsFigure: true })).toBeNull();
    expect(questionParts({ ...base, stem: 'STEM', partText: 'PART', showsFigure: true, imageUrl: 'x.png' })).toEqual({ stem: 'STEM', part: 'PART' });
  });
});
