// @vitest-environment jsdom
import React from 'react';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const getBundles = vi.fn();
vi.mock('@/services/bundleService', () => ({ bundleService: { getBundles: (...a: unknown[]) => getBundles(...a) } }));

import BundlesCard from '../flow/BundlesCard';

afterEach(() => { cleanup(); getBundles.mockReset(); });

describe('BundlesCard on Start', () => {
  it('shows bundles with their price in credits and a way to see them all', async () => {
    getBundles.mockResolvedValue({ content: [{ id: 7, name: 'Pure Maths 1', price: 3 }] });
    render(<BundlesCard />);
    const link = await screen.findByRole('link', { name: 'Pure Maths 1' });
    expect(link.getAttribute('href')).toBe('/bundles/7');
    expect(screen.getByText('300 credits')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'See all bundles' }).getAttribute('href')).toBe('/bundles');
    expect(getBundles).toHaveBeenCalledWith({ page: 0, size: 3 });
  });

  it('shows nothing when there are no bundles or they cannot be loaded', async () => {
    for (const load of [() => Promise.resolve({ content: [] }), () => Promise.reject(new Error('down'))]) {
      getBundles.mockImplementationOnce(load);
      const { container, unmount } = render(<BundlesCard />);
      await waitFor(() => expect(getBundles).toHaveBeenCalled());
      await new Promise((r) => setTimeout(r, 0));
      expect(container.innerHTML).toBe('');
      unmount();
    }
  });
});
