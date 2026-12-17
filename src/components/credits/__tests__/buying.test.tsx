// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import CreditCheckout from '@/components/credits/CreditCheckout';
import PriceTables from '@/components/pricing/PriceTables';
import { creditService } from '@/services/creditService';
import { paymentService } from '@/services/paymentService';
import { pricingService } from '@/services/pricingService';

beforeEach(() => vi.restoreAllMocks());
afterEach(cleanup);

const balance = (aiCredits: number, trialCredits = 0) =>
  vi.spyOn(creditService, 'getCredits').mockResolvedValue({ paperCredits: 0, videoCredits: 0, aiCredits, trialCredits });

const sheet = (onBought = vi.fn()) =>
  render(<CreditCheckout visible credits={200} description="Cart" order={{ kind: 'CART' }} onClose={vi.fn()} onBought={onBought} />);

describe('buying with credits', () => {
  it('spends them with one request id, and says so', async () => {
    balance(300);
    const buy = vi.spyOn(paymentService, 'buy').mockResolvedValue({ creditsSpent: 200, balance: 100 });
    const bought = vi.fn();
    sheet(bought);
    fireEvent.click(await screen.findByRole('button', { name: 'Buy for 200 credits' }));
    await screen.findByText('It is in your account now.');
    expect(buy).toHaveBeenCalledWith({ kind: 'CART' }, expect.stringMatching(/^[0-9a-f-]{36}$/));
    expect(bought).toHaveBeenCalled();
  });

  it('still says what was bought after the cart behind it empties', async () => {
    balance(300);
    vi.spyOn(paymentService, 'buy').mockResolvedValue({ creditsSpent: 200, balance: 100 });
    const props = { visible: true, order: { kind: 'CART' as const }, onClose: vi.fn() };
    const view = render(<CreditCheckout {...props} credits={200} description="2 bundles" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Buy for 200 credits' }));
    await screen.findByText('It is in your account now.');
    view.rerender(<CreditCheckout {...props} credits={0} description="0 bundles" />);
    expect(screen.getByText('2 bundles')).toBeTruthy();
    expect(screen.getByText('200 credits')).toBeTruthy();
  });

  it('does not count free trial credits, and points to where credits are sold', async () => {
    balance(210, 20);
    sheet();
    await screen.findByText('Not enough credits');
    expect(screen.queryByRole('button', { name: /Buy for/ })).toBeNull();
    expect(screen.getByRole('link', { name: 'Get credits' }).getAttribute('href')).toBe('/wallet');
  });

  it('a refused purchase says nothing was bought', async () => {
    balance(300);
    vi.spyOn(paymentService, 'buy').mockRejectedValue({ response: { status: 402 } });
    sheet();
    fireEvent.click(await screen.findByRole('button', { name: 'Buy for 200 credits' }));
    await waitFor(() => expect(screen.getByText(/do not have enough credits/)).toBeTruthy());
  });
});

describe('the price page', () => {
  it('lists packs in their currency and every action with its maximum', async () => {
    vi.spyOn(pricingService, 'list').mockResolvedValue({
      packs: [{ code: 'STARTER', label: 'Starter', price: 3, currency: 'USD', credits: 300 }],
      actions: [{ code: 'MARK_50', label: 'Mark your own paper', credits: 100, maxCredits: 150 },
        { code: 'BUNDLE_PAPER', label: 'A bundle paper', credits: 100, maxCredits: 150 }],
    });
    render(<PriceTables />);
    await screen.findByText('$3.00');
    const rows = screen.getAllByRole('row').map((r) => r.textContent);
    expect(rows).toContain('Mark your own paper100150');
    expect(rows).toContain('A bundle paper100100');
  });
  it('says roughly how many small papers a pack buys, from the live price', async () => {
    vi.spyOn(pricingService, 'list').mockResolvedValue({
      packs: [{ code: 'STARTER', label: 'Starter', price: 3, currency: 'USD', credits: 300 }],
      actions: [{ code: 'MARK_25', label: 'Mark your own paper, up to 25 marks', credits: 60, maxCredits: 90 }],
    });
    render(<PriceTables />);
    await screen.findByText('About 5 papers of up to 25 marks');
  });
});
