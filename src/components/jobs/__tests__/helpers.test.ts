import { describe, expect, it } from 'vitest';
import {
  STEPS, applyDoubtChoice, doubtsLeft, doubtsLeftLabel, flagLabel, formatMarks, formatPercent, graphPoints,
  polylineFor, schemeSourceLabel, scoreSummary, sortDoubtsFirst, stepAnnouncement, stepStatuses,
} from '../helpers';
import { ReviewItem } from '@/types/marking';

const item = (id: string, n: number): ReviewItem => ({
  questionId: id, label: id, transcript: '', doubts: Array.from({ length: n }, (_, i) => ({ id: `${id}d${i}`, text: 'x', prompt: 'p', options: ['a'] })),
});

describe('score formatting', () => {
  it('formats marks and percent', () => {
    expect(formatMarks(7, 10)).toBe('7 / 10');
    expect(formatMarks(2.5, 4)).toBe('2.5 / 4');
    expect(formatPercent(66.6)).toBe('67%');
    const s = scoreSummary({ totalAwarded: 3, totalAvailable: 4, percent: 75 });
    expect(s).toMatchObject({ marks: '3 / 4', percent: '75%' });
    expect(s.note).toMatch(/only counts the questions you answered/);
  });
  it('labels scheme source and flags', () => {
    expect(schemeSourceLabel('AI')).toBe('AI-written scheme');
    expect(schemeSourceLabel('UPLOADED')).toBe('Official scheme');
    expect(flagLabel('NEEDS_REVIEW')).toMatch(/not sure/);
    expect(flagLabel('SOME_FLAG')).toBe('Flagged for a second look'); // raw codes never reach the student
    expect(flagLabel('NOT_SUBMITTED')).toMatch(/Not submitted/);
  });
});

describe('doubt ordering', () => {
  it('puts items with doubts first, most open doubts first, stable otherwise', () => {
    const items = [item('a', 0), item('b', 1), item('c', 3), item('d', 0), item('e', 1)];
    expect(sortDoubtsFirst(items).map((i) => i.questionId)).toEqual(['c', 'b', 'e', 'a', 'd']);
  });
  it('counts doubts left and labels them', () => {
    const items = [item('a', 2), item('b', 1)];
    expect(doubtsLeft(items, new Set(['ad0']))).toBe(2);
    expect(doubtsLeftLabel(0)).toBe('No doubts left');
    expect(doubtsLeftLabel(1)).toBe('1 doubt left');
    expect(doubtsLeftLabel(3)).toBe('3 doubts left');
  });
  it('applies a choice to the first occurrence only, and leaves text alone when absent', () => {
    expect(applyDoubtChoice('x2 + x2', 'x2', 'x²')).toBe('x² + x2');
    expect(applyDoubtChoice('abc', 'zzz', 'q')).toBe('abc');
  });
});

describe('status to step mapping', () => {
  it('maps running steps', () => {
    expect(stepStatuses({ state: 'RUNNING', stepIndex: 4 })).toEqual(['done', 'done', 'done', 'current', 'upcoming', 'upcoming']);
    expect(stepStatuses({ state: 'RUNNING', step: 'SCHEME' })[2]).toBe('current');
    expect(stepAnnouncement({ state: 'RUNNING', stepIndex: 1 })).toBe('Step 1 of 6: Reading your answers.');
  });
  it('queued is step 1, awaiting review waits on step 2, done is all done, failed stops the current step', () => {
    expect(stepStatuses({ state: 'QUEUED' })[0]).toBe('current');
    expect(stepStatuses({ state: 'AWAITING_REVIEW', stepIndex: 2 })).toEqual(['done', 'waiting', 'upcoming', 'upcoming', 'upcoming', 'upcoming']);
    expect(stepStatuses({ state: 'DONE' }).every((s) => s === 'done')).toBe(true);
    expect(stepStatuses({ state: 'FAILED', stepIndex: 4 })[3]).toBe('failed');
    expect(STEPS).toHaveLength(6);
  });
});

describe('graph diagrams', () => {
  it('reads pair and object points, rejects junk', () => {
    expect(graphPoints({ points: [[0, 0], [1, 2]] })).toEqual([{ x: 0, y: 0 }, { x: 1, y: 2 }]);
    expect(graphPoints({ points: [{ x: 0, y: 1 }, { x: 2, y: 3 }] })).toHaveLength(2);
    expect(graphPoints({ points: [[0, 0]] })).toBeNull();
    expect(graphPoints({ points: [[0, 'a'], [1, 2]] })).toBeNull();
    expect(graphPoints(null)).toBeNull();
  });
  it('scales into the box with y flipped', () => {
    expect(polylineFor([{ x: 0, y: 0 }, { x: 10, y: 10 }], 100, 100, 10)).toBe('10.0,90.0 90.0,10.0');
  });
});
