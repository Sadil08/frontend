// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';

vi.mock('@/services/bundleService', () => ({ getBundles: vi.fn() }));
import { getBundles } from '@/services/bundleService';
import { useBundles } from '../useBundles';

const get = getBundles as unknown as ReturnType<typeof vi.fn>;
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe('useBundles', () => {
  it('says it failed (not "no bundles") when the server errors, and Try again asks again', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    get.mockRejectedValueOnce(new Error('502'));
    const filters = { name: 'retry-case' };
    const { result } = renderHook(() => useBundles(filters));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.failed).toBe(true);
    expect(result.current.bundles).toEqual([]);

    get.mockResolvedValueOnce({ content: [{ id: 1, name: 'A' }], totalElements: 1 });
    act(() => result.current.retry());
    await waitFor(() => expect(result.current.bundles).toHaveLength(1));
    expect(result.current.failed).toBe(false);
    expect(get).toHaveBeenCalledTimes(2);
  });
});
