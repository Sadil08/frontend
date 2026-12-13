import { describe, expect, it } from 'vitest';
import {
  COUNT_UP_MS,
  countUpValue,
  defaultSelection,
  firstSentence,
  flagNotes,
  markSplit,
  needsReview,
  notSubmittedCount,
  parseSchemeLine,
  questionAriaLabel,
  questionStatus,
  resolveLines,
  resultState,
  reviewCount,
  verdictOf,
} from '../resultModel';
// @ts-ignore the mock API is plain JS (it is shared with the headless gate)
import { RESULTS } from '../../../../../scripts/mock-api.mjs';
import type { JobResult, QuestionResult } from '@/types/marking';

const q = (over: Partial<QuestionResult> = {}): QuestionResult => ({ questionId: 'q', label: '1', awarded: 0, max: 2, reasons: [], schemeLines: [], flags: [], ...over });

describe('parseSchemeLine', () => {
  it('reads the code, its marks and the text', () => {
    expect(parseSchemeLine('M1 differentiates correctly')).toMatchObject({ code: 'M1', kind: 'M', marks: 1, text: 'differentiates correctly' });
    expect(parseSchemeLine('b2: both forces shown')).toMatchObject({ code: 'B2', kind: 'B', marks: 2, text: 'both forces shown' });
  });
  it('gives a line without a code no code', () => {
    expect(parseSchemeLine('just words')).toMatchObject({ code: null, kind: null });
  });
});

describe('verdictOf', () => {
  it('reads earned and lost wording; the earlier word wins when both appear', () => {
    expect(verdictOf('M1 earned: ok')).toBe('awarded');
    expect(verdictOf('A1 lost: arithmetic slip')).toBe('lost');
    expect(verdictOf('M1 not met, although the idea was correct')).toBe('lost');
    expect(verdictOf('M1 hmm')).toBeNull();
  });
});

describe('resolveLines', () => {
  it('matches lines to reasons by code, in order when a code repeats', () => {
    const r = resolveLines(q({ awarded: 2, max: 3, schemeLines: ['M1 a', 'M1 b', 'A1 c'], reasons: ['M1 earned: a', 'M1 lost: b', 'A1 earned: c'] }));
    expect(r.source).toBe('reasons');
    expect(r.lines.map((l) => l.state)).toEqual(['awarded', 'lost', 'awarded']);
  });
  it('falls back to the order of the lines, and says so, when the reasons do not say', () => {
    const r = resolveLines(q({ awarded: 2, max: 4, schemeLines: ['M1 a', 'M1 b', 'A1 c', 'A1 d'] }));
    expect(r.source).toBe('order');
    expect(r.lines.map((l) => l.state)).toEqual(['awarded', 'awarded', 'lost', 'lost']);
  });
  it('does not guess when the reasons contradict the awarded total', () => {
    const r = resolveLines(q({ awarded: 1, max: 2, schemeLines: ['M1 a', 'A1 b'], reasons: ['M1 earned', 'A1 earned'] }));
    expect(r.source).toBe('order');
    expect(r.lines.filter((l) => l.state === 'awarded')).toHaveLength(1);
  });
  it('is not mappable when the lines do not add up to the question marks, or a line has no code', () => {
    expect(resolveLines(q({ max: 5, awarded: 1, schemeLines: ['M1 a'] })).source).toBeNull();
    expect(resolveLines(q({ max: 2, awarded: 1, schemeLines: ['M1 a', 'no code'] })).source).toBeNull();
    expect(resolveLines(q({ max: 2, awarded: 0, schemeLines: [] })).source).toBeNull();
  });
  it('is not mappable when the awarded marks cannot be made from whole lines', () => {
    expect(resolveLines(q({ max: 4, awarded: 1, schemeLines: ['B2 a', 'B2 b'] })).source).toBeNull();
  });
});

describe('question and page status', () => {
  it('separates not submitted from zero', () => {
    expect(questionStatus(q({ flags: ['NOT_SUBMITTED'] }))).toBe('not-submitted');
    expect(questionStatus(q({ awarded: 2 }))).toBe('full');
    expect(questionStatus(q({ awarded: 1 }))).toBe('partial');
    expect(questionStatus(q({ awarded: 0 }))).toBe('none');
  });
  it('reads flags as plain words, never raw codes', () => {
    const notes = flagNotes(['NEEDS_REVIEW', 'ALTERNATIVE_METHOD', 'WHATEVER_NEW', 'NOT_SUBMITTED']);
    expect(notes.map((n) => n.kind)).toEqual(['review', 'info', 'review']);
    expect(notes.every((n) => !/[A-Z]{2,}_[A-Z]/.test(n.text))).toBe(true);
  });
  it('counts review and not-submitted, leaving skipped questions out of the review count', () => {
    const r = { perQuestion: [q({ flags: ['NEEDS_REVIEW'] }), q({ flags: ['NOT_SUBMITTED', 'NEEDS_REVIEW'] }), q()] };
    expect(reviewCount(r)).toBe(1);
    expect(notSubmittedCount(r)).toBe(1);
    expect(needsReview(q({ flags: ['ERROR_CARRIED_FORWARD'] }))).toBe(false);
  });
  it('names the page state', () => {
    expect(resultState({ perQuestion: [], totalAvailable: 0, totalAwarded: 0 })).toBe('empty');
    expect(resultState({ perQuestion: [], totalAvailable: 8, totalAwarded: 8 })).toBe('full');
    expect(resultState({ perQuestion: [], totalAvailable: 8, totalAwarded: 3 })).toBe('partial');
    expect(resultState({ perQuestion: [], totalAvailable: 8, totalAwarded: 0 })).toBe('none');
  });
  it('spells out each question for a screen reader', () => {
    expect(questionAriaLabel(q({ label: '2(a)', awarded: 2, max: 5 }))).toBe('Question 2(a): 2 out of 5 marks, marks lost');
    expect(questionAriaLabel(q({ label: '3', flags: ['NOT_SUBMITTED'] }))).toBe('Question 3: not submitted, left out of your total');
    expect(questionAriaLabel(q({ label: '4', awarded: 1, max: 2, flags: ['NEEDS_REVIEW'] }))).toContain('needs a second look');
  });
  it('opens on the first question that lost marks', () => {
    const r = { perQuestion: [q({ questionId: 'a', awarded: 2 }), q({ questionId: 'b', awarded: 1 })] };
    expect(defaultSelection(r)).toBe('b');
    expect(defaultSelection({ perQuestion: [] })).toBeNull();
  });
});

describe('markSplit', () => {
  it('adds up method, accuracy and independent marks over submitted questions only', () => {
    const r = RESULTS.partial as unknown as JobResult;
    const s = markSplit(r)!;
    expect(s.parts.map((p) => p.kind)).toEqual(['method', 'accuracy', 'independent']);
    const sum = s.parts.reduce((n, p) => n + p.awarded, 0);
    expect(sum).toBeLessThanOrEqual(r.totalAwarded);
    expect(s.estimated).toBe(true);
    expect(s.unattributed).toBeGreaterThan(0); // the question with codes that do not add up
  });
  it('is null when no question can be mapped, and exact when every line was matched to a reason', () => {
    expect(markSplit({ perQuestion: [q({ max: 5, schemeLines: ['M1 x'] })] })).toBeNull();
    const exact = markSplit({ perQuestion: [RESULTS.full.perQuestion[0] as QuestionResult] })!;
    expect(exact.estimated).toBe(false);
    expect(exact.parts.find((p) => p.kind === 'method')).toMatchObject({ awarded: 2, available: 2 });
    expect(exact.parts.find((p) => p.kind === 'accuracy')).toMatchObject({ awarded: 1, available: 1 });
  });
});

describe('count-up and text helpers', () => {
  it('starts at 0, eases out, ends exactly on the target and never overshoots', () => {
    expect(countUpValue(0, COUNT_UP_MS, 9)).toBe(0);
    expect(countUpValue(COUNT_UP_MS, COUNT_UP_MS, 9)).toBe(9);
    expect(countUpValue(COUNT_UP_MS * 2, COUNT_UP_MS, 9)).toBe(9);
    let prev = 0;
    for (let t = 0; t <= COUNT_UP_MS; t += 50) {
      const v = countUpValue(t, COUNT_UP_MS, 9);
      expect(v).toBeGreaterThanOrEqual(prev);
      expect(v).toBeLessThanOrEqual(9);
      prev = v;
    }
    expect(COUNT_UP_MS).toBeLessThan(900);
  });
  it('keeps the first sentence of feedback and trims long ones', () => {
    expect(firstSentence('Good start. Then it stops.')).toBe('Good start.');
    expect(firstSentence(null)).toBe('');
    expect(firstSentence('x'.repeat(300)).length).toBeLessThanOrEqual(140);
  });
});
