// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { GraphShow, Show } from '@/services/explanationService';
import Animation from '../kits';
import { tickStep } from '../graph';
import ExplanationPlayer from '../ExplanationPlayer';

afterEach(cleanup);

const draw = (show: Show, p: number) => render(<Animation show={show} p={p} />).container;

const graph: GraphShow = {
  type: 'graph', x: [-5, 5], y: [-6, 6], equal: false,
  curves: [{ label: 'y = 1/x', paths: [[[-5, -0.2], [-0.2, -5]], [[0.2, 5], [5, 0.2]]] }],
  asymptotes: [{ label: 'x = 0', from: [0, -6], to: [0, 6] }, { label: 'y = 0', from: [-5, 0], to: [5, 0] }],
  marks: [{ x: 1, y: 1, label: '(1, 1)' }],
  shade: [[1, 0], [1, 1], [2, 0.5], [2, 0]],
  note: 'a = 2',
};

const mechanics: Show[] = [
  { type: 'forces', support: 'string', string: 127, forces: [{ label: 'T', dir: 127 }, { label: '10 N', dir: 270 }, { label: '7.5 N', dir: 0 }] },
  { type: 'forces', support: 'incline', angle: 75, forces: [{ label: 'R', dir: 165 }] },
  { type: 'forces', support: 'floor', forces: [{ label: 'mg', dir: 270 }] },
  { type: 'circle', plane: 'vertical', centre: 'O', from: 37, to: 118, slack: true, forces: ['T', 'mg'] },
  { type: 'circle', plane: 'horizontal', centre: 'C', angle: 5, forces: ['T'] },
  { type: 'projectile', time: 4, particles: [{ label: 'P', path: [[0, 0], [21, 16], [42, -24]] }], meet: { x: 42, y: -24 } },
  { type: 'collision', stage: 'before', spheres: [{ label: 'A', mass: 'm', v: 'u', angle: 34 }, { label: 'B', mass: 'km', v: '', angle: 0 }] },
  { type: 'collision', stage: 'after', spheres: [{ label: 'A', mass: 'm', v: 'vA', angle: 180 }, { label: 'B', mass: 'km', v: 'vB', angle: 0 }] },
];

describe('graphs and mechanics drawings', () => {
  it('draw at every moment with no broken values', () => {
    for (const show of [graph, { ...graph, equal: true, x: [-1, 40] as [number, number] }, ...mechanics]) {
      for (const p of [0, 0.3, 0.6, 0.85, 1]) {
        expect(draw(show, p).innerHTML, `${show.type} at ${p}`).not.toMatch(/NaN|Infinity|undefined/);
        cleanup();
      }
    }
  });

  it('a graph names its curve, asymptotes and points, and draws each piece of the curve separately', () => {
    const c = draw(graph, 1);
    for (const text of ['y = 1/x', 'x = 0', '(1, 1)', 'a = 2']) expect(c.textContent).toContain(text);
    expect(c.querySelectorAll('[data-curve] path')).toHaveLength(2);
    expect(tickStep(10)).toBe(2);
    expect(tickStep(0.7)).toBeCloseTo(0.2);
  });

  it('the meeting point and the slack string appear only at the end', () => {
    expect(draw(mechanics[5], 0.5).textContent).not.toContain('(42, -24)');
    cleanup();
    expect(draw(mechanics[5], 1).textContent).toContain('(42, -24)');
    cleanup();
    expect(draw(mechanics[3], 1).textContent).toContain('T = 0');
  });

  it('the written working stays under a graph, but not under a picture that writes its own', () => {
    const scene = (show: Show) => ({ id: 'e', questionId: 1, script: { title: 't', scenes: [{ say: 's', lines: ['Horizontal asymptote'], show }] } });
    expect(render(<ExplanationPlayer explanation={scene(graph)} />).container.textContent).toContain('Horizontal asymptote');
    cleanup();
    const balance: Show = { type: 'balance', stage: 'check', a: 2, b: 3, c: 11, variable: 'x' };
    expect(render(<ExplanationPlayer explanation={scene(balance)} />).container.textContent).not.toContain('Horizontal asymptote');
  });
});
