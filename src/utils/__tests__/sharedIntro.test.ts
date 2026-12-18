import { describe, expect, it } from 'vitest';
import { questionNumber, splitIntro } from '../sharedIntro';

const INTRO = 'A particle of weight 10 N is attached to a light elastic string fixed at A.';
describe('splitIntro', () => {
  it('finds the introduction two parts share, and what is the later part\'s own', () => {
    const r = splitIntro(`${INTRO}\n\nFind the tension.`, `${INTRO}\n\nFind the extension.`);
    expect(r).toEqual({ intro: INTRO, rest: 'Find the tension.' });
  });
  it('shares nothing when the parts differ from the first paragraph, or the common part is tiny', () => {
    expect(splitIntro('Find x.\n\nThen y.', 'Solve it.\n\nThen y.')).toBeNull();
    expect(splitIntro('Given x.\n\nFind y.', 'Given x.\n\nFind z.')).toBeNull();
  });
  it('never leaves a part with nothing of its own', () => {
    expect(splitIntro(INTRO, INTRO)).toBeNull();
  });
});
describe('questionNumber', () => {
  it('takes the number a part belongs to', () => {
    expect(questionNumber('2(b)')).toBe('2');
    expect(questionNumber('12')).toBe('12');
    expect(questionNumber(undefined)).toBe('');
  });
});
