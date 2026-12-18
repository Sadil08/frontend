// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { clearOtherAttempts, getAllAnswers, updateAnswer } from '../paperAttemptStorage';

/** FE-2: answers saved in the browser do not wait there for the next person. */
describe('saved answers on a shared computer', () => {
  beforeEach(() => localStorage.clear());

  it('keeps only the signed-in student’s answers', () => {
    updateAnswer(1, 7, 3, { answerText: 'mine' });
    updateAnswer(1, 17, 3, { answerText: 'theirs' });
    localStorage.setItem('edify-locale', 'fr');
    clearOtherAttempts(7);
    expect(getAllAnswers(1, 7).size).toBe(1);
    expect(getAllAnswers(1, 17).size).toBe(0);
    expect(localStorage.getItem('edify-locale')).toBe('fr');
  });

  it('keeps none after signing out', () => {
    updateAnswer(1, 7, 3, { answerText: 'mine' });
    clearOtherAttempts();
    expect(getAllAnswers(1, 7).size).toBe(0);
  });
});
