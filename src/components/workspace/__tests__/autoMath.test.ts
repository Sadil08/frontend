import { describe, expect, it } from 'vitest';
import { autoMath } from '../math';

describe('autoMath matrix blocks', () => {
  it('typesets a whole vmatrix/pmatrix block, with & and row breaks inside, as one formula', () => {
    const raw = String.raw`\begin{vmatrix} \mathbf{i} & j & k \\ 5 & -2 & 1 \end{vmatrix} = \begin{pmatrix} 0 \\ 8 \\ 16 \end{pmatrix} Finds direction of line.`;
    const out = autoMath(raw);
    expect(out).toContain(String.raw`$\begin{vmatrix} \mathbf{i} & j & k \\ 5 & -2 & 1 \end{vmatrix}$`);
    expect(out).toContain(String.raw`$\begin{pmatrix} 0 \\ 8 \\ 16 \end{pmatrix}$`);
    expect(out).toContain('Finds direction of line.');
  });
});

describe('autoMath', () => {
  it('leaves prose and text with dollar signs alone', () => {
    expect(autoMath('Correct sum of marks')).toBe('Correct sum of marks');
    expect(autoMath('so $x^2$ here')).toBe('so $x^2$ here');
  });
  it('wraps a bare power inside a sentence', () => {
    expect(autoMath('Correct sum of x^2 and mean')).toBe('Correct sum of $x^2$ and mean');
    expect(autoMath('unbiased sample variance s^2.')).toBe('unbiased sample variance $s^2$.');
  });
  it('wraps whole formulas and stops at prose', () => {
    expect(autoMath('\\sum x = 723, \\sum x^2 = 42261 (\\sum x = 723 implied by AWRT 55.6 for \\bar{x};')).toBe(
      '$\\sum x = 723, \\sum x^2 = 42261 (\\sum x = 723$ implied by AWRT 55.6 for $\\bar{x}$;',
    );
  });
  it('keeps spaces inside braces in one piece', () => {
    expect(autoMath('13.07 \\text{ km h}^{-1}')).toBe('$13.07 \\text{ km h}^{-1}$');
  });
});
