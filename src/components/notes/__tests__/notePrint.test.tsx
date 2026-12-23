// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/services/uploadService', () => ({ uploadService: { getUrl: vi.fn().mockResolvedValue({ url: 'https://files.test/a.png' }) } }));
import NotePrint from '../NotePrint';
import type { NoteBlock } from '@/services/noteService';

afterEach(cleanup);

describe('print view', () => {
  it('lays out every page with its question and typed notes, shown only when printing', () => {
    const blocks: NoteBlock[] = [
      { id: 'q1', type: 'QUESTION', paperId: 1, questionId: 1, label: '1(a)', text: 'Solve $x^2=4$' },
      { id: 't1', type: 'TEXT', text: 'x = 2 or -2' },
      { id: 'p', type: 'PAGE' },
      { id: 't2', type: 'TEXT', text: 'second page' },
    ];
    render(<NotePrint title="Pad" blocks={blocks} />);
    const root = screen.getByTestId('note-print');
    expect(root.className).toContain('hidden');
    expect(root.className).toContain('print:block');
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(2);
    expect(root.textContent).toContain('x = 2 or -2');
    expect(root.textContent).toContain('second page');
    expect(root.querySelector('.katex-html')).toBeTruthy();
  });

  it('prints pasted photos with their caption', async () => {
    render(<NotePrint title="Pad" blocks={[{ id: 'a', type: 'IMAGE', fileId: 'f1', caption: 'Printed question' }]} />);
    await waitFor(() => expect(screen.getByAltText('Printed question').getAttribute('src')).toBe('https://files.test/a.png'));
  });
});
