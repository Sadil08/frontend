import { describe, expect, it } from 'vitest';
import { boxProblem, parseBox } from '../adminFigureService';

describe('parseBox', () => {
  it('reads four numbers', () => expect(parseBox('131,225,408,775')).toEqual([131, 225, 408, 775]));
  it('gives null for nothing or the wrong shape', () => {
    expect(parseBox(null)).toBeNull();
    expect(parseBox('1,2,3')).toBeNull();
    expect(parseBox('a,b,c,d')).toBeNull();
  });
});

describe('boxProblem', () => {
  const ok = { page: 2, top: 100, left: 100, bottom: 500, right: 600 };
  it('accepts a sensible box', () => expect(boxProblem(ok)).toBeNull());
  it('refuses a box outside the page, a tiny one, page 0 and fractions', () => {
    expect(boxProblem({ ...ok, bottom: 1200 })).toMatch(/inside the page/);
    expect(boxProblem({ ...ok, bottom: 110 })).toMatch(/too small/);
    expect(boxProblem({ ...ok, page: 0 })).toMatch(/Page/);
    expect(boxProblem({ ...ok, top: 1.5 })).toMatch(/whole numbers/);
  });
});
