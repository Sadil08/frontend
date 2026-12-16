export type CreditLevel = 'zero' | 'low' | 'ok';

/** zero: cannot mark; low: exactly one left; ok otherwise. */
export function creditLevel(n: number): CreditLevel {
  return n <= 0 ? 'zero' : n === 1 ? 'low' : 'ok';
}

export const creditWord = (n: number) => `${n} ${n === 1 ? 'paper credit' : 'paper credits'}`;

/** Terms exactly as the product works (SPEC: spend on marking start, refund on failure, first paper free, no payments yet). */
export const CREDIT_TERMS: string[] = [
  'One paper credit marks one paper.',
  'A credit is held when marking starts. You are never charged twice for the same paper.',
  'If marking fails on our side, the credit is returned to you automatically.',
  'Confirm what we read within 7 days. After that the credit stays used, because your answers have been read.',
  'Your first paper is free when you sign in with Google.',
  'There is no subscription and nothing renews by itself.',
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
      return { tone: 'positive', title: 'Payment confirmed', body: 'Your purchase is now available.', action: { label: 'Go to dashboard', href: '/dashboard' } };
    case 'slow':
      return {
        tone: 'caution',
        title: 'We are still confirming your payment',
        body: 'This can take a minute. If you were charged, your purchase will appear on your dashboard shortly.',
        action: { label: 'Go to dashboard', href: '/dashboard' },
      };
    case 'cancelled':
      return { tone: 'caution', title: 'Payment cancelled', body: 'No payment was taken.', action: { label: 'Back to cart', href: '/cart' } };
    default:
      return { tone: 'pen', title: 'Payment was not completed', body: 'You have not been charged for this order.', action: { label: 'Back to cart', href: '/cart' } };
  }
}
