// @vitest-environment jsdom
import { render, screen, waitFor, fireEvent, cleanup } from '@testing-library/react';
import { vi, test, expect, beforeEach, afterEach } from 'vitest';

const { purchase, push, removeFromCart, addToCart, cart } = vi.hoisted(() => ({
  purchase: vi.fn(), push: vi.fn(), removeFromCart: vi.fn(), addToCart: vi.fn(),
  cart: { items: [] as { id: number; name: string; price: number; description: string }[] },
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push, replace: vi.fn() }) }));
vi.mock('@/services/bundleService', () => ({ bundleService: { purchaseBundle: (...a: unknown[]) => purchase(...a) } }));
vi.mock('@/context/CartContext', () => ({ useCart: () => ({ items: cart.items, addToCart, removeFromCart, clearCart: vi.fn(), total: 0, cartCount: cart.items.length, loading: false }) }));
vi.mock('@/ui/v2', async () => ({ ...await vi.importActual<object>('@/ui/v2'), useToast: () => ({ push: vi.fn() }) }));
vi.mock('@/components/v2student/legacy/StudentPage', () => ({ __esModule: true, default: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
vi.mock('@/components/credits/CreditCheckout', () => ({ __esModule: true, default: ({ visible, credits }: { visible: boolean; credits: number }) => (visible ? <p>checkout {credits}</p> : null) }));

import { PublicBundleCard } from '../PublicBundleCard';
import CartPage from '@/app/cart/page';

const bundle = (price: number) => ({ id: 2, name: 'Paper pack', description: 'd', price, type: 'ESSAY', examType: null, isPastPaper: false }) as never;

afterEach(cleanup);
beforeEach(() => {
  vi.clearAllMocks();
  cart.items = [];
  purchase.mockResolvedValue(undefined);
  removeFromCart.mockResolvedValue(undefined);
});

test('a free bundle says Free and is claimed straight away, not put in the cart', async () => {
  render(<PublicBundleCard bundle={bundle(0)} />);
  expect(screen.getByText('Free')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: /for free/i }));
  await waitFor(() => expect(purchase).toHaveBeenCalledWith(2));
  expect(push).toHaveBeenCalledWith('/bundles/2');
  expect(addToCart).not.toHaveBeenCalled();
});

test('a paid bundle shows credits, never dollars, and goes to the cart', () => {
  render(<PublicBundleCard bundle={bundle(1.5)} />);
  expect(screen.getByText(/150 credits/)).toBeTruthy();
  expect(document.body.textContent).not.toMatch(/\$/);
  fireEvent.click(screen.getByRole('button', { name: /add .* to cart/i }));
  expect(addToCart).toHaveBeenCalled();
});

test('a cart with only a free bundle claims it instead of asking for credits', async () => {
  cart.items = [{ id: 2, name: 'Paper pack', price: 0, description: 'd' }];
  render(<CartPage />);
  fireEvent.click(screen.getByRole('button', { name: /get it free/i }));
  await waitFor(() => expect(purchase).toHaveBeenCalledWith(2));
  await waitFor(() => expect(removeFromCart).toHaveBeenCalledWith(2));
  expect(screen.queryByText(/^checkout/)).toBeNull();
});

test('a mixed cart claims the free bundle, then charges only for the paid one', async () => {
  cart.items = [
    { id: 2, name: 'Free pack', price: 0, description: 'd' },
    { id: 3, name: 'Paid pack', price: 2, description: 'd' },
  ];
  render(<CartPage />);
  fireEvent.click(screen.getByRole('button', { name: /buy with credits/i }));
  await waitFor(() => expect(purchase).toHaveBeenCalledWith(2));
  expect(await screen.findByText('checkout 200')).toBeTruthy();
  expect(purchase).not.toHaveBeenCalledWith(3);
});
