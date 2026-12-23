// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import ChatDrawer from '../ChatDrawer';

afterEach(cleanup);

describe('the AI panel drawer', () => {
  it('starts closed with an open button, keeps its content mounted, and opens and closes', () => {
    render(<ChatDrawer><input aria-label="Your question" defaultValue="" /></ChatDrawer>);
    const panel = document.getElementById('note-ai-panel')!;
    expect(panel.hasAttribute('inert')).toBe(true);
    fireEvent.change(document.querySelector('input')!, { target: { value: 'half typed' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ask AI about this notepad' }));
    expect(panel.hasAttribute('inert')).toBe(false);
    expect((screen.getByLabelText('Your question') as HTMLInputElement).value).toBe('half typed');
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(panel.hasAttribute('inert')).toBe(true);
    expect((document.querySelector('input') as HTMLInputElement).value).toBe('half typed');
  });

  it('closes with Escape', () => {
    render(<ChatDrawer><p>hi</p></ChatDrawer>);
    fireEvent.click(screen.getByRole('button', { name: 'Ask AI about this notepad' }));
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(document.getElementById('note-ai-panel')!.hasAttribute('inert')).toBe(true);
  });
});
