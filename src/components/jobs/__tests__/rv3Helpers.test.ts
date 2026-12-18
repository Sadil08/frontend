import { describe, expect, it } from 'vitest';
import { applyChoice, initialSpans, reviewImages, scoreSummary, isNotSubmitted } from '../helpers';

describe('M1 doubts: re-pick and duplicate snippets', () => {
  it('a second pick replaces the first choice, not the original snippet', () => {
    const t0 = 'area = x3 + 1';
    let spans = initialSpans(t0, [{ id: 'd1', text: 'x3' }]);
    const a = applyChoice(t0, spans, 'd1', 'x²');
    expect(a.transcript).toBe('area = x² + 1');
    spans = a.spans;
    const b = applyChoice(a.transcript, spans, 'd1', 'x³');
    expect(b.transcript).toBe('area = x³ + 1');
    expect(b.found).toBe(true);
    expect(applyChoice(b.transcript, b.spans, 'd1', 'x4').transcript).toBe('area = x4 + 1');
  });
  it('two doubts with the same snippet map to the first and second occurrence', () => {
    const t0 = '? + 3 = ?';
    const spans = initialSpans(t0, [{ id: 'a', text: '?' }, { id: 'b', text: '?' }]);
    const r1 = applyChoice(t0, spans, 'b', '7');
    expect(r1.transcript).toBe('? + 3 = 7');
    const r2 = applyChoice(r1.transcript, r1.spans, 'a', '10');
    expect(r2.transcript).toBe('10 + 3 = 7');
    const r3 = applyChoice(r2.transcript, r2.spans, 'b', '8'); // b moved right by one character
    expect(r3.transcript).toBe('10 + 3 = 8');
  });
  it('uses backend offsets when they match the snippet', () => {
    const t0 = '2 + 2 = 2';
    const spans = initialSpans(t0, [{ id: 'd', text: '2', start: 8, end: 9 }]);
    expect(applyChoice(t0, spans, 'd', 'z').transcript).toBe('2 + 2 = z');
  });
  it('follows the snippet when the student edited the text before it, and reports when it is gone', () => {
    const t0 = 'x3 + 1';
    const spans = initialSpans(t0, [{ id: 'd', text: 'x3' }]);
    const edited = 'so, x3 + 1';
    expect(applyChoice(edited, spans, 'd', 'x²').transcript).toBe('so, x² + 1');
    const gone = applyChoice('nothing here', spans, 'd', 'x²');
    expect(gone.found).toBe(false);
    expect(gone.transcript).toBe('nothing here');
  });
});

describe('M2 every answer page is shown', () => {
  it('prefers imageUrls, falls back to imageUrl, and is empty for typed answers', () => {
    expect(reviewImages({ imageUrls: ['/a', '/b'], imageUrl: '/a' })).toEqual(['/a', '/b']);
    expect(reviewImages({ imageUrl: '/a' })).toEqual(['/a']);
    expect(reviewImages({ imageUrls: [], imageUrl: null })).toEqual([]);
  });
});

describe('L8 result edge cases', () => {
  it('no available marks does not render "0 / 0 0%"', () => {
    const s = scoreSummary({ totalAwarded: 0, totalAvailable: 0, percent: 0 });
    expect(s.marks).not.toMatch(/0 \/ 0/);
    expect(s.percent).toBe('');
  });
  it('recognises unsubmitted questions', () => {
    expect(isNotSubmitted({ flags: ['NOT_SUBMITTED'] })).toBe(true);
    expect(isNotSubmitted({ flags: [] })).toBe(false);
  });
});
