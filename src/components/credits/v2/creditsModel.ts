export type CreditLevel = 'zero' | 'ok';

/** zero: nothing to spend and no free paper. */
export function creditLevel(credits: number, freePapers: number): CreditLevel {
  return credits <= 0 && freePapers <= 0 ? 'zero' : 'ok';
}

export const creditWord = (n: number) => `${n} ${n === 1 ? 'credit' : 'credits'}`;

/** A bundle's price is kept in dollars; it is bought with credits, one a cent. */
export const asCredits = (dollars: number | null | undefined) => Math.round((dollars ?? 0) * 100);

/** What a bundle costs in words: "Free", or its credits. Never dollars: one wallet of credits pays for everything. */
export const priceWord = (dollars: number | null | undefined) => (asCredits(dollars) <= 0 ? 'Free' : creditWord(asCredits(dollars)));

export const isFreePrice = (dollars: number | null | undefined) => asCredits(dollars) <= 0;

export const freePaperWord = (n: number) => (n === 1 ? '1 free paper' : `${n} free papers`);

/** Terms exactly as the product works. */
export const CREDIT_TERMS: string[] = [
  'Credits pay for everything: marking papers, videos, questions about your notes and bundles.',
  'Each action has a set price, shown before you start, with the most it could cost.',
  'Credits are set aside when work starts. If it fails on our side, nothing is charged.',
  'Confirm what we read within 7 days. After that, what reading your answers cost is not returned.',
  'Your first paper is free when you sign in with Google.',
  'Credits you buy do not expire, except Exam year pack credits, which last 12 months. There is no subscription and nothing renews by itself.',
];

export type PaymentView = 'checking' | 'paid' | 'slow' | 'failed' | 'cancelled';

export interface PaymentCopy {
  tone: 'info' | 'positive' | 'caution' | 'pen';
  title: string;
  body: string;
  /** primary action */
  action?: { label: string; href: string };
  secondary?: { label: string; href: string };
}

export function paymentCopy(v: PaymentView): PaymentCopy {
  switch (v) {
    case 'checking':
      return { tone: 'info', title: 'Confirming your payment', body: 'This usually takes a few seconds. You can stay on this page.' };
    case 'paid':
      return { tone: 'positive', title: 'Payment confirmed', body: 'Your credits have been added.', action: { label: 'See your credits', href: '/wallet' } };
    case 'slow':
      return {
        tone: 'caution',
        title: 'We are still confirming your payment',
        body: 'This can take a minute. If you were charged, your credits will appear shortly.',
        action: { label: 'See your credits', href: '/wallet' },
      };
    case 'cancelled':
      return { tone: 'caution', title: 'Payment cancelled', body: 'No payment was taken.', action: { label: 'Back to credits', href: '/wallet' } };
    default:
      return { tone: 'pen', title: 'Payment was not completed', body: 'You have not been charged for this order.', action: { label: 'Back to credits', href: '/wallet' } };
  }
}
