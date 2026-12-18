// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { Show } from '@/services/explanationService';
import Animation from '../kits';

afterEach(cleanup);

const draw = (show: Show, p: number) => render(<Animation show={show} p={p} />).container;
const balance = (stage: Extract<Show, { type: 'balance' }>['stage'], a = 2, b = 3, c = 11): Show => ({ type: 'balance', stage, a, b, c, variable: 'x' });

describe('animations', () => {
  it('every picture draws at every moment, for the largest and smallest numbers, with no broken values', () => {
    const shows: Show[] = [
      ...(['puzzle', 'balance', 'remove', 'share', 'open', 'check'] as const).flatMap((s) => [balance(s), balance(s, 1, 1, 24), balance(s, 4, 8, 24)]),
      { type: 'numberline', start: -5, jumps: [12, -20, 3] },
      { type: 'angles', shape: 'triangle', known: [20, 25], missing: 135 },
      { type: 'angles', shape: 'triangle', known: [150, 15], missing: 15 },
      { type: 'angles', shape: 'line', known: [130], missing: 50 },
    ];
    for (const show of shows) {
      for (const p of [0, 0.2, 0.45, 0.7, 1]) {
        expect(draw(show, p).innerHTML, `${JSON.stringify(show)} at ${p}`).not.toMatch(/NaN|Infinity|undefined/);
        cleanup();
      }
    }
  });

  it('shows the right working: both sides lose the same, and the answer appears only after it is worked out', () => {
    expect(draw(balance('remove'), 1).textContent).toContain('2x = 8');
    cleanup();
    expect(draw(balance('open'), 0.3).textContent).not.toContain('x = 4');
    cleanup();
    expect(draw(balance('open'), 1).textContent).toContain('x = 4');
    cleanup();
    expect(draw({ type: 'angles', shape: 'triangle', known: [50, 60], missing: 70 }, 1).textContent).toContain('180° − 50° − 60° = 70°');
    cleanup();
    expect(draw({ type: 'numberline', start: 2, jumps: [3, -4] }, 1).textContent).toContain('2 + 3 − 4 = 1');
  });
});
