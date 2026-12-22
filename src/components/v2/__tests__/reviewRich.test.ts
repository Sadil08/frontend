import { describe, expect, it } from 'vitest';
import { asMath, richPieces } from '../flow/reviewHighlight';

describe('richPieces', () => {
  it('splits maths from text and marks the formula holding a doubt', () => {
    const text = 'So $\\sqrt{\\frac{2222}{13}}$ km';
    const p = richPieces(text, { d1: { start: 12, end: 16, text: '2222' } }, new Set());
    expect(p.map((x) => x.kind)).toEqual(['text', 'math', 'text']);
    expect(p[1].doubtId).toBe('d1');
  });
  it('wraps bare latex options', () => {
    expect(asMath('\\frac{1}{2}')).toBe('$\\frac{1}{2}$');
    expect(asMath('x3')).toBe('x3');
  });
});
