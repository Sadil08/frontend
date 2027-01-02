// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import PayForStudent from '../PayForStudent';
import { paymentService } from '@/services/paymentService';

vi.mock('@/services/paymentService', () => ({ paymentService: { payOffer: vi.fn(), payByLink: vi.fn() } }));

const offer = { status: 'OPEN' as const, student: 'amaya', pack: 'Exam year', credits: 5000, validMonths: 12, price: 40, currency: 'USD' };

describe('paying for a student', () => {
  afterEach(() => { cleanup(); vi.clearAllMocks(); });

  it('shows the price and the time limit, and pays with the typed email', async () => {
    vi.mocked(paymentService.payOffer).mockResolvedValue(offer);
    render(<PayForStudent token="abc" />);
    expect(await screen.findByText('$40.00')).toBeTruthy();
    expect(screen.getByText(/within 12 months/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/your email/i), { target: { value: 'parent@example.com' } });
    fireEvent.submit(screen.getByRole('button', { name: /pay with card/i }).closest('form')!);
    expect(paymentService.payByLink).toHaveBeenCalledWith('abc', 'parent@example.com');
  });

  it('offers nothing to pay once paid', async () => {
    vi.mocked(paymentService.payOffer).mockResolvedValue({ ...offer, status: 'PAID' });
    render(<PayForStudent token="abc" />);
    expect(await screen.findByText(/paid\. thank you/i)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /pay with card/i })).toBeNull();
  });
});
