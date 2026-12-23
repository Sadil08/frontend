import { describe, expect, it } from 'vitest';
import { newMistakePages, mistakePage } from '../mistakesPad';
import type { Mistake } from '@/types/marking';

const m = (id: string): Mistake => ({ id, jobId: 'j', questionId: 'q', label: '1(a)', questionText: 'Solve x', awarded: 1, max: 3, topic: 't', subject: 's', board: 'b', tag: 'CARELESS', note: 'check signs', createdAt: '' });

describe('mistakes pad', () => {
  it('makes a page with the question, the tag and room to write', () => {
    const b = mistakePage(m('abc'));
    expect(b.map((x) => x.type)).toEqual(['PAGE', 'TEXT', 'INK']);
    expect((b[1] as { text: string }).text).toContain('1(a) (1/3)');
    expect((b[1] as { text: string }).text).toContain('Careless slip');
  });
  it('copes with ids that arrive as numbers', () => {
    expect(mistakePage(m(1 as unknown as string))[0].id).toBe('m-1');
  });
  it('puts the real question at the top of the page when the paper is known', () => {
    const b = mistakePage({ ...m('5'), paperId: 7, questionId: '197' } as Mistake);
    expect(b.map((x) => x.type)).toEqual(['QUESTION', 'TEXT', 'INK']);
    expect(b[0]).toMatchObject({ id: 'm-5', paperId: 7, questionId: 197 });
    expect((b[1] as { text: string }).text).toBe('Careless slip\n\ncheck signs');
  });
  it('skips mistakes the pad already has', () => {
    const have = mistakePage(m('abc'));
    expect(newMistakePages(have, [m('abc')])).toEqual([]);
    expect(newMistakePages(have, [m('abc'), m('def')]).length).toBe(3);
  });
});
