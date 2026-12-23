// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';

vi.mock('@/utils/apiClient', () => ({ default: { get: vi.fn() } }));
import apiClient from '@/utils/apiClient';
import { featureService, useFeatures, useVideoOn } from '../featureService';

const get = vi.mocked(apiClient.get);
beforeEach(() => featureService.reset());
afterEach(() => vi.unstubAllEnvs());

describe('server switches', () => {
  it('shows what the server says is on', async () => {
    get.mockReset().mockResolvedValue({ data: { video: true, noteChat: false, beta: true } });
    const { result } = renderHook(() => useFeatures());
    await waitFor(() => expect(result.current.video).toBe(true));
    expect(result.current.beta).toBe(true);
    expect(result.current.noteChat).toBe(false);
  });

  it('means "nothing extra" when the server cannot be asked', async () => {
    get.mockReset().mockRejectedValue(new Error('down'));
    const { result } = renderHook(() => useVideoOn());
    await new Promise((r) => setTimeout(r, 10));
    expect(result.current).toBe(false);
  });

  it('lets a build force video on', () => {
    vi.stubEnv('NEXT_PUBLIC_AI_VIDEO', '1');
    get.mockReset().mockResolvedValue({ data: { video: false, noteChat: false, beta: false } });
    const { result } = renderHook(() => useVideoOn());
    expect(result.current).toBe(true);
  });
});
