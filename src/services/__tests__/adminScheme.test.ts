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
});
