import { describe, expect, it } from 'vitest';
import { linesMarks } from '../adminSchemeService';

describe('linesMarks', () => {
  it('adds up the mark codes of the lines', () => {
    expect(linesMarks(['M1 differentiates', 'A1 3x^2', 'A1 -12x', 'M1 sets to zero', 'A1 x = 0 and 4'])).toBe(5);
    expect(linesMarks(['B2 both roots', 'SC1 one root'])).toBe(3);
  });
  it('counts a line with no code for nothing', () => {
    expect(linesMarks(['Accept equivalent forms', 'M1 method'])).toBe(1);
  });

  it('counts follow-through, dependent and ordinal codes', () => {
    expect(linesMarks(['M1 method', 'A1ft follow through'])).toBe(2);
    expect(linesMarks(['B1 first', 'DB1 dependent', 'B1 last'])).toBe(3);
    expect(linesMarks(['B1 a', 'M1 b', 'A1 c', 'DM1 d', 'A1 e'])).toBe(5);
    expect(linesMarks(['1st M1 first method', '2nd M1 second method', 'A1* given answer'])).toBe(3);
    expect(linesMarks(['M1 x', 'ddM1 y', 'A1FT z'])).toBe(3);
  });

  it('still ignores lines without a code', () => {
    expect(linesMarks(['OR', 'Accept equivalent', 'M1 method'])).toBe(1);
  });
});
