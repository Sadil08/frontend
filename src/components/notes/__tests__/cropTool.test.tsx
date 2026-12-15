// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import CropTool from '../CropTool';

afterEach(cleanup);

function setup() {
  const onCrop = vi.fn();
  render(<CropTool src="blob:x" onCrop={onCrop} onCancel={() => undefined} />);
  const img = document.querySelector('img') as HTMLImageElement;
  Object.defineProperty(img, 'clientWidth', { value: 400 });
  Object.defineProperty(img, 'clientHeight', { value: 300 });
  fireEvent.load(img);
  return { area: screen.getByRole('group', { name: 'Picture to crop' }), onCrop };
}
const use = () => screen.getByRole('button', { name: 'Use this part' }) as HTMLButtonElement;

describe('the crop tool', () => {
  it('cannot be used until a big enough part is chosen, and "Select all" chooses everything', () => {
    setup();
    expect(use().disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Select all' }));
    expect(use().disabled).toBe(false);
    expect(screen.getByTestId('crop-rect').getAttribute('style')).toContain('width: 400px');
  });

  it('the arrow keys move the box and shift-arrows resize it', () => {
    const { area } = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Select all' }));
    fireEvent.keyDown(area, { key: 'ArrowLeft', shiftKey: true });
    expect(screen.getByTestId('crop-rect').getAttribute('style')).toContain('width: 390px');
    fireEvent.keyDown(area, { key: 'ArrowRight' });
    expect(screen.getByTestId('crop-rect').getAttribute('style')).not.toContain('left: 0px');
  });

  it('a tiny tap is not a crop', () => {
    const { area } = setup();
    area.getBoundingClientRect = () => ({ left: 0, top: 0, width: 400, height: 300, right: 400, bottom: 300, x: 0, y: 0, toJSON: () => ({}) });
    fireEvent.pointerDown(area, { clientX: 50, clientY: 50, pointerId: 1 });
    fireEvent.pointerMove(area, { clientX: 52, clientY: 52, pointerId: 1 });
    fireEvent.pointerUp(area, { pointerId: 1 });
    expect(use().disabled).toBe(true);
  });

  it('dragging chooses a part', () => {
    const { area } = setup();
    area.getBoundingClientRect = () => ({ left: 0, top: 0, width: 400, height: 300, right: 400, bottom: 300, x: 0, y: 0, toJSON: () => ({}) });
    fireEvent.pointerDown(area, { clientX: 50, clientY: 50, pointerId: 1 });
    fireEvent.pointerMove(area, { clientX: 250, clientY: 200, pointerId: 1 });
    fireEvent.pointerUp(area, { pointerId: 1 });
    expect(use().disabled).toBe(false);
    expect(screen.getByTestId('crop-rect').getAttribute('style')).toContain('width: 200px');
  });
});
