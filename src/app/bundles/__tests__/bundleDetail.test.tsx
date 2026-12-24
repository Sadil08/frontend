// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';

const mine = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), usePathname: () => '/bundles/2', useParams: () => ({ id: '2' }) }));
vi.mock('@/context/CartContext', () => ({ useCart: () => ({ addToCart: vi.fn(), items: [] }) }));
vi.mock('@/components/v2student/legacy/StudentPage', () => ({ default: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
vi.mock('@/components/BundleWorkList', () => ({ default: ({ bundleId }: { bundleId: number }) => <div data-testid="work-list">papers of {bundleId}</div> }));
vi.mock('@/ui/v2', async (orig) => ({ ...(await orig<object>()), useToast: () => ({ push: vi.fn() }) }));
vi.mock('@/services/bundleService', () => ({
  bundleService: {
    getBundle: vi.fn().mockResolvedValue({ id: 2, name: 'Test bundle', description: 'd', price: 0, examTypeName: 'Cambridge', type: 'ESSAY', isPastPaper: true }),
    getMyBundles: (...a: unknown[]) => mine(...a),
    purchaseBundle: vi.fn(),
  },
}));

import BundleDetailPage from '../[id]/page';

beforeEach(() => mine.mockReset());
afterEach(cleanup);

describe('/bundles/[id]', () => {
  it('shows the get-it button, and does not crash, for someone who has not got the bundle', async () => {
    mine.mockResolvedValue([]);
    render(<BundleDetailPage />);
    expect((await screen.findAllByRole('button', { name: /get it free/i })).length).toBeGreaterThan(0);
    expect(screen.queryByTestId('work-list')).toBeNull();
  });

  it('lists the papers through the workspace list (real attempts left) for an owner', async () => {
    mine.mockResolvedValue([{ bundleId: 2 }]);
    render(<BundleDetailPage />);
    expect(await screen.findByTestId('work-list')).toBeTruthy();
    expect(screen.getAllByText('Purchased').length).toBeGreaterThan(0);
  });
});
