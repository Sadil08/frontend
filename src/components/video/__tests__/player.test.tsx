// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ExplanationPlayer, { asMath, sceneMs } from '../ExplanationPlayer';

const EXPLANATION = { id: 'e1', questionId: 1, script: { title: 'Two answers', scenes: [
  { say: 'First we rearrange.', lines: ['cos x = -1/2'] },
  { say: 'Then look at the curve.', lines: [], points: [[0, 1], [3, -1]] as [number, number][] },
] } };

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('explanation player', () => {
  it('shows maths as maths, with or without the dollar signs', () => {
    expect(asMath('\\frac{dy}{dx} = 6x')).toBe('$\\frac{dy}{dx} = 6x$');
    expect(asMath('y = 3x^2')).toBe('$y = 3x^2$');
    expect(asMath('so $x = 2$')).toBe('so $x = 2$');
    expect(asMath('Add the two terms')).toBe('Add the two terms');
    const script = { title: 'Differentiating $x^2$', scenes: [{ say: 'That gives $2x$.', lines: ['\\frac{d}{dx}x^2 = 2x'] }] };
    const { container } = render(<ExplanationPlayer explanation={{ ...EXPLANATION, script }} />);
    expect(container.querySelectorAll('[data-math]')).toHaveLength(3);
  });

  it('plays through the scenes and stops at the end, with no voice available', () => {
    vi.useFakeTimers();
    render(<ExplanationPlayer explanation={EXPLANATION} />);
    expect(screen.getByText('First we rearrange.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    act(() => vi.advanceTimersByTime(sceneMs('First we rearrange.')));
    expect(screen.getByText('Then look at the curve.')).toBeTruthy();
    expect(screen.getByRole('img', { name: 'Graph' })).toBeTruthy();
    act(() => vi.advanceTimersByTime(sceneMs('Then look at the curve.')));
    expect(screen.getByRole('button', { name: 'Play' })).toBeTruthy();
    expect(screen.getByText(/can be wrong/)).toBeTruthy();
  });
});
