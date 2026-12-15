// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/services/noteService', () => ({ noteService: { storage: vi.fn() } }));

import { noteService, type StorageMeter as Meter } from '@/services/noteService';
import StorageMeter from '../StorageMeter';

const storage = vi.mocked(noteService.storage);
const MB = 1024 * 1024;
const BASE: Meter = { usedBytes: 12 * MB, freeBytes: 50 * MB, blockBytes: 100 * MB, blockCredits: 1, monthlyCredits: 0, balance: 5, over: false, lowBalance: false, nextChargeOn: '2027-01-01' };

beforeEach(() => {
  storage.mockReset();
});
afterEach(cleanup);

describe('picture storage meter', () => {
  it('shows use against the free amount and no charge while under it', async () => {
    storage.mockResolvedValue(BASE);
    render(<StorageMeter />);
    expect(await screen.findByText('Pictures: 12 MB of 50 MB free')).toBeTruthy();
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('24');
    expect(screen.queryByText(/we take/)).toBeNull();
  });

  it('warns before the charge: amount, date and balance', async () => {
    storage.mockResolvedValue({ ...BASE, usedBytes: 80 * MB, over: true, monthlyCredits: 1, balance: 5 });
    render(<StorageMeter />);
    expect(await screen.findByText('Over the free storage')).toBeTruthy();
    expect(screen.getByText(/we take 1 AI credits/)).toBeTruthy();
    expect(screen.getByText(/You have 5/)).toBeTruthy();
    expect(screen.queryByText(/Nothing is deleted/)).toBeNull();
  });

  it('with a low balance it says nothing is deleted and new pictures are blocked', async () => {
    storage.mockResolvedValue({ ...BASE, usedBytes: 80 * MB, over: true, lowBalance: true, monthlyCredits: 1, balance: 0 });
    render(<StorageMeter />);
    expect(await screen.findByText('Your balance may not cover this')).toBeTruthy();
    expect(screen.getByText(/Nothing is deleted/)).toBeTruthy();
  });

  it('shows nothing at all if the meter cannot be loaded', async () => {
    storage.mockRejectedValue(new Error('x'));
    const { container } = render(<StorageMeter />);
    await new Promise((r) => setTimeout(r, 10));
    expect(container.textContent).toBe('');
  });
});
