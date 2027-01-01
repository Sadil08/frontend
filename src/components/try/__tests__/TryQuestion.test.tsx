// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import TryQuestion from '../TryQuestion';
import { tryService } from '@/services/tryService';

vi.mock('@/components/CaptchaBox', () => ({ default: () => null }));

const OPEN = { enabled: true, questions: [{ id: 4, topic: 'Algebra', text: 'Solve 5(x − 2) = 2x + 11.', marks: 3 }] };

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('try one question', () => {
  it('says it is closed, and offers the free paper, when the server has it off', async () => {
    vi.spyOn(tryService, 'page').mockResolvedValue({ enabled: false, questions: [] });
    render(<TryQuestion />);
    expect(await screen.findByText(/not open at the moment/)).toBeTruthy();
    expect(screen.queryByRole('textbox')).toBeNull();
  });

  it('marks what was typed and then asks for the sign-up', async () => {
    vi.spyOn(tryService, 'page').mockResolvedValue(OPEN);
    const mark = vi.spyOn(tryService, 'mark').mockResolvedValue({ awarded: 2, max: 3, lines: ['5x − 10 = 2x + 11', 'x = 5'], reasons: ['M1 earned', 'A1 lost'], evidence: [1, 2], feedback: 'Check the subtraction.' });
    render(<TryQuestion />);
    fireEvent.change(await screen.findByRole('textbox'), { target: { value: '5x − 10 = 2x + 11\nx = 5' } });
    fireEvent.click(screen.getByRole('button', { name: 'Mark it' }));
    expect(await screen.findByText('2 / 3 marks')).toBeTruthy();
    expect(mark).toHaveBeenCalledWith(4, '5x − 10 = 2x + 11\nx = 5');
    expect(screen.getByRole('link', { name: 'Mark my first paper free' }).getAttribute('href')).toBe('/register');
  });

  it('shows the reason when the server refuses', async () => {
    vi.spyOn(tryService, 'page').mockResolvedValue(OPEN);
    vi.spyOn(tryService, 'mark').mockRejectedValue({ response: { status: 429, data: { message: 'You have used today\'s free tries.' } } });
    render(<TryQuestion />);
    fireEvent.change(await screen.findByRole('textbox'), { target: { value: 'x = 7' } });
    fireEvent.click(screen.getByRole('button', { name: 'Mark it' }));
    expect((await screen.findByRole('alert')).textContent).toContain('free tries');
  });
});
