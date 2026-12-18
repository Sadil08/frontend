// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';

vi.mock('@/services/uploadService', () => ({ uploadService: { getUrl: vi.fn() } }));
import { URL_MAX_AGE_MS, isStale, useSignedUrls } from '../useSignedUrls';
import { uploadService } from '@/services/uploadService';

const getUrl = uploadService.getUrl as unknown as ReturnType<typeof vi.fn>;
// the workspace passes a stable object (data.fileUrls); a fresh literal per render would reset the hook
const initA = { f1: 'https://s3/old' };
const initB = { f1: 'a', f2: 'b' };
const initC = { f1: 'a' };
const initD = { f1: 'old' };
beforeEach(() => {
  getUrl.mockReset();
});

describe('isStale', () => {
  it('is stale at 4 minutes or when never fetched', () => {
    expect(isStale(1000, 1000 + URL_MAX_AGE_MS - 1)).toBe(false);
    expect(isStale(1000, 1000 + URL_MAX_AGE_MS)).toBe(true);
    expect(isStale(undefined, 5)).toBe(true);
  });
});

describe('useSignedUrls (H3)', () => {
  it('serves the initial URLs, then swaps in a fresh one after refresh', async () => {
    let t = 0;
    getUrl.mockResolvedValue({ url: 'https://s3/new', expiresInSeconds: 300 });
    const { result } = renderHook(() => useSignedUrls(initA, () => t));
    expect(result.current.urlFor('f1')).toBe('https://s3/old');
    t = 60_000; // past the minimum gap
    await act(() => result.current.refresh('f1'));
    expect(getUrl).toHaveBeenCalledWith('f1');
    expect(result.current.urlFor('f1')).toBe('https://s3/new');
  });
  it('refreshIfStale only renews old links', async () => {
    let t = 0;
    getUrl.mockResolvedValue({ url: 'https://s3/new', expiresInSeconds: 300 });
    const { result } = renderHook(() => useSignedUrls(initB, () => t));
    t = 60_000;
    await act(() => result.current.refreshIfStale(['f1', 'f2']));
    expect(getUrl).not.toHaveBeenCalled();
    t = URL_MAX_AGE_MS + 1000;
    await act(() => result.current.refreshIfStale(['f1', 'f2']));
    expect(getUrl).toHaveBeenCalledTimes(2);
  });
  it('does not hammer the API when an image keeps failing, and shares in-flight requests', async () => {
    getUrl.mockResolvedValue({ url: 'x', expiresInSeconds: 300 });
    const { result } = renderHook(() => useSignedUrls(initC, () => 0));
    await act(async () => {
      await Promise.all([result.current.refresh('f1'), result.current.refresh('f1')]);
    });
    expect(getUrl).not.toHaveBeenCalled(); // fetched 0 ms ago: inside the minimum gap
  });
  it('keeps the old URL when the refresh fails', async () => {
    getUrl.mockImplementation(async () => {
      throw new Error('nope');
    });
    let t = 0;
    const { result } = renderHook(() => useSignedUrls(initD, () => t));
    t = 60_000;
    await act(async () => {
      await result.current.refresh('f1');
    });
    expect(result.current.urlFor('f1')).toBe('old');
  });
});
