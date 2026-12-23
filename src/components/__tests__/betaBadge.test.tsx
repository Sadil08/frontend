// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';

vi.mock('@/utils/apiClient', () => ({ default: { get: vi.fn() } }));
import apiClient from '@/utils/apiClient';
import { featureService } from '@/services/featureService';
import BetaBadge from '../BetaBadge';

beforeEach(() => featureService.reset());
afterEach(cleanup);

describe('beta badge', () => {
  it('shows when the server says beta, and not otherwise', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({ data: { video: false, noteChat: false, beta: true } });
    render(<BetaBadge />);
    await waitFor(() => expect(screen.getByTestId('beta-badge').textContent).toBe('Beta'));
    cleanup();
    featureService.reset();
    vi.mocked(apiClient.get).mockResolvedValue({ data: { video: true, noteChat: true, beta: false } });
    render(<BetaBadge />);
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByTestId('beta-badge')).toBeNull();
  });
});
