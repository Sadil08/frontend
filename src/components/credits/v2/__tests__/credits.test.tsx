// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';

vi.mock('@/services/creditService', () => ({ creditService: { getCredits: vi.fn() } }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: () => undefined, push: () => undefined }), usePathname: () => '/wallet' }));
vi.mock('@/context/AuthContext', () => ({ useAuth: () => ({ user: { role: 'STUDENT' }, logout: () => undefined }) }));
vi.mock('@/config/brand', async (orig) => ({ ...(await orig<typeof import('@/config/brand')>()), useBrand: () => ({ name: 'Edify', tagline: '', supportEmail: '', domain: '' }) }));
import CreditsV2, { PaymentStatusV2 } from '../CreditsV2';
import { CREDIT_TERMS, creditLevel, creditWord, paymentCopy } from '../creditsModel';
import { creditService } from '@/services/creditService';

const getCredits = creditService.getCredits as unknown as ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.resetAllMocks();
  localStorage.clear();
});
afterEach(cleanup);

describe('creditsModel', () => {
  it('names the level and speaks the balance', () => {
    expect(creditLevel(0, 0)).toBe('zero');
    expect(creditLevel(0, 1)).toBe('ok'); // the free paper is something to use
    expect(creditLevel(5, 0)).toBe('ok');
    expect(creditWord(1)).toBe('1 credit');
    expect(creditWord(3)).toBe('3 credits');
  });
  it('states the terms the product really has: set aside on start, nothing charged on failure, no expiry or renewal', () => {
    const text = CREDIT_TERMS.join(' ');
    expect(text).toMatch(/set aside when work starts/);
    expect(text).toMatch(/nothing is charged/);
    expect(text).toMatch(/do not expire/);
    expect(text).toMatch(/nothing renews/);
  });
  it('gives every payment view a status word and, except while checking, a next step', () => {
    for (const v of ['checking', 'paid', 'slow', 'failed', 'cancelled'] as const) {
      const c = paymentCopy(v);
      expect(c.title.length).toBeGreaterThan(5);
      if (v !== 'checking') expect(c.action?.href).toBeTruthy();
    }
    expect(paymentCopy('failed').body).toMatch(/not been charged/);
  });
});

describe('CreditsV2', () => {
  it('shows the balance as one spoken phrase with a tabular numeral', async () => {
    getCredits.mockResolvedValue({ paperCredits: 1, videoCredits: 0, aiCredits: 300 });
    render(<CreditsV2 />);
    const card = await screen.findByTestId('balance-card');
    expect(within(card).getByTestId('balance-num').getAttribute('aria-label')).toBe('300 credits');
    expect(within(card).getByText('Plus 1 free paper.')).toBeTruthy();
    expect(within(card).getByTestId('balance-num').className).toMatch(/v2s-tabular/);
    expect(within(card).getByRole('link', { name: 'Mark a paper' })).toBeTruthy();
    expect(card.getAttribute('data-level')).toBe('ok');
  });

  it('says which credits are the free trial, and when they lapse', async () => {
    getCredits.mockResolvedValue({ paperCredits: 1, videoCredits: 0, aiCredits: 25, trialCredits: 12.5, trialEndsAt: '2026-12-30T12:00:00Z' });
    render(<CreditsV2 />);
    const card = await screen.findByTestId('balance-card');
    expect(within(card).getByTestId('trial-note').textContent).toBe('12.5 of these are your free trial. Use them by 30 December. They cannot buy bundles.');
  });

  it('says nothing about a trial once it is used up or over', async () => {
    getCredits.mockResolvedValue({ paperCredits: 1, videoCredits: 0, aiCredits: 5, trialCredits: 0, trialEndsAt: null });
    render(<CreditsV2 />);
    await screen.findByTestId('balance-card');
    expect(screen.queryByTestId('trial-note')).toBeNull();
  });

  it('zero credits: a callout with words, no marking button', async () => {
    getCredits.mockResolvedValue({ paperCredits: 0, videoCredits: 0 });
    render(<CreditsV2 />);
    const card = await screen.findByTestId('balance-card');
    expect(within(card).getByText('No credits left')).toBeTruthy();
    expect(within(card).queryByRole('link', { name: 'Mark a paper' })).toBeNull();
  });

  it('a balance that cannot load says so and offers a retry; the terms still show', async () => {
    getCredits.mockRejectedValue(new Error('Something went wrong on our end.'));
    render(<CreditsV2 />);
    expect(await screen.findByText('We could not load your balance')).toBeTruthy();
    expect(screen.getAllByRole('button', { name: 'Try again' }).length).toBeGreaterThan(0);
    expect(screen.getByTestId('credit-terms')).toBeTruthy();
  });

  it('payment status uses a status block with a word, and failed ones are announced', () => {
    getCredits.mockResolvedValue({ paperCredits: 1, videoCredits: 0 });
    render(<PaymentStatusV2 view="failed" />);
    expect(screen.getByRole('alert').textContent).toMatch(/Payment was not completed/);
    expect(screen.getByRole('link', { name: 'Back to credits' }).getAttribute('href')).toBe('/wallet');
  });
});
