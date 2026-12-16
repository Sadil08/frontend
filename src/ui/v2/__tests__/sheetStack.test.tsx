// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Sheet } from '../Sheet';

afterEach(cleanup);

describe('a sheet opened over another sheet', () => {
  it('takes Escape for itself, leaving the one underneath open', () => {
    const under = vi.fn();
    const over = vi.fn();
    const both = (top: boolean) => (
      <>
        <Sheet open onClose={under} title="Under">first</Sheet>
        <Sheet open={top} onClose={over} title="Over">second</Sheet>
      </>
    );
    const { rerender } = render(both(false));
    rerender(both(true));
    fireEvent.keyDown(screen.getByText('second'), { key: 'Escape' });
    expect(over).toHaveBeenCalledTimes(1);
    expect(under).not.toHaveBeenCalled();
    rerender(both(false));
    fireEvent.keyDown(screen.getByText('first'), { key: 'Escape' });
    expect(under).toHaveBeenCalledTimes(1);
  });
});
