import { describe, expect, it } from 'vitest';
import { pairFiles, pairKey, roleOf } from '../pairFiles';

const f = (name: string) => ({ name });

describe('pairFiles', () => {
  it('pairs Cambridge and Edexcel names by what is left after the role word', () => {
    const r = pairFiles([f('9231_s22_qp_13.pdf'), f('9231_s22_ms_13.pdf'), f('WFM02_01_que_20220119.pdf'), f('WFM02_01_rms_20220119.pdf')]);
    expect(r.pairs).toHaveLength(2);
    expect(r.pairs[0].questionPapers.map((x) => x.name)).toEqual(['9231_s22_qp_13.pdf']);
    expect(r.pairs[0].markSchemes.map((x) => x.name)).toEqual(['9231_s22_ms_13.pdf']);
    expect(r.pairs[1].markSchemes[0].name).toBe('WFM02_01_rms_20220119.pdf');
    expect(r.unknown).toEqual([]);
  });

  it('does not mix up different papers of the same series', () => {
    const r = pairFiles([f('9231_s22_qp_13.pdf'), f('9231_s22_qp_42.pdf'), f('9231_s22_ms_42.pdf')]);
    const p13 = r.pairs.find((p) => p.key.endsWith('13'))!;
    expect(p13.markSchemes).toEqual([]);
    expect(r.pairs.find((p) => p.key.endsWith('42'))!.markSchemes).toHaveLength(1);
  });

  it('keeps the pages of one paper together and sets aside files that do not say what they are', () => {
    const r = pairFiles([f('Paper 1 question paper part1.pdf'), f('Paper 1 question paper part2.pdf'), f('scan0001.jpg')]);
    expect(r.unknown.map((x) => x.name)).toEqual(['scan0001.jpg']);
    expect(r.pairs[0].questionPapers).toHaveLength(2);
  });

  it('knows a mark scheme from words such as "mark scheme" and "answers"', () => {
    expect(roleOf('Further Maths Mark Scheme June 2022.pdf')).toBe('MARK_SCHEME');
    expect(roleOf('maths answers.pdf')).toBe('MARK_SCHEME');
    expect(roleOf('maths question paper.pdf')).toBe('QUESTION_PAPER');
    expect(pairKey('9231_s22_ms_13.pdf')).toBe(pairKey('9231_s22_qp_13.pdf'));
  });
});
