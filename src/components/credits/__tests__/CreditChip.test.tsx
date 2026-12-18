// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';

let role: string | null = 'STUDENT';
vi.mock('@/context/AuthContext', () => ({ useAuth: () => ({ user: role ? { role } : null }) }));
vi.mock('next/navigation', () => ({ usePathname: () => '/start' }));
vi.mock('@/services/creditService', () => ({ creditService: { getCredits: vi.fn() } }));
import CreditChip from '../CreditChip';
import { notifyCreditsChanged } from '../events';
import { creditService } from '@/services/creditService';

const getCredits = creditService.getCredits as unknown as ReturnType<typeof vi.fn>;
beforeEach(() => { vi.resetAllMocks(); role = 'STUDENT'; });
afterEach(cleanup);

describe('CreditChip', () => {
  it('shows the paper credit balance for students and refreshes after marking', async () => {
    getCredits.mockResolvedValueOnce({ paperCredits: 1, videoCredits: 0 }).mockResolvedValue({ paperCredits: 0, videoCredits: 0 });
    render(<CreditChip />);
    expect((await screen.findByTestId('credit-chip')).textContent).toBe('0 credits · 1 free paper');
    await act(async () => { notifyCreditsChanged(); });
    expect((await screen.findByText('0 credits'))).toBeTruthy();
  });

  it('shows the AI balance too, so money left is never shown as nothing', async () => {
    getCredits.mockResolvedValue({ paperCredits: 0, videoCredits: 0, aiCredits: 41.8 });
    render(<CreditChip />);
    expect((await screen.findByTestId('credit-chip')).textContent).toBe('41 credits');
  });

  it('renders nothing for non-students and when logged out, and without calling the API', async () => {
    for (const r of ['ADMIN', 'TEACHER', null]) {
      role = r;
      const { container, unmount } = render(<CreditChip />);
      expect(container.textContent).toBe('');
      unmount();
    }
    expect(getCredits).not.toHaveBeenCalled();
  });

  it('hides itself when the balance cannot be loaded', async () => {
    getCredits.mockRejectedValue(new Error('x'));
    const { container } = render(<CreditChip />);
    await act(async () => {});
    expect(container.textContent).toBe('');
  });
});
