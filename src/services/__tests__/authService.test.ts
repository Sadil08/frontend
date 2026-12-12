import { describe, it, expect, beforeEach, vi, type Mocked } from 'vitest';
import { getGoogleConfig, googleLogin } from '../authService';
import apiClient from '@/utils/apiClient';

vi.mock('@/utils/apiClient');
const mockApiClient = apiClient as Mocked<typeof apiClient>;

describe('authService - Google sign-in', () => {
  beforeEach(() => vi.clearAllMocks());

  it('reads the public Google config', async () => {
    mockApiClient.get.mockResolvedValue({ data: { enabled: true, clientId: 'abc.apps.googleusercontent.com' } });
    const cfg = await getGoogleConfig();
    expect(mockApiClient.get).toHaveBeenCalledWith('/api/auth/google/config');
    expect(cfg).toEqual({ enabled: true, clientId: 'abc.apps.googleusercontent.com' });
  });

  it('sends only the Google ID token and returns our session token', async () => {
    mockApiClient.post.mockResolvedValue({ data: { token: 'our.jwt' } });
    const res = await googleLogin('google.id.token');
    expect(mockApiClient.post).toHaveBeenCalledWith('/api/auth/google', { idToken: 'google.id.token' });
    expect(res.token).toBe('our.jwt');
  });
});
