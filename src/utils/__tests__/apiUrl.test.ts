import { afterEach, describe, expect, it, vi } from 'vitest';

const load = async () => (await import('@/utils/apiUrl')).API_URL;

describe('API_URL', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('stays empty (same domain) when set to an empty value, as in the Docker image', async () => {
    vi.stubEnv('NEXT_PUBLIC_API_URL', '');
    expect(await load()).toBe('');
  });

  it('uses the configured address', async () => {
    vi.stubEnv('NEXT_PUBLIC_API_URL', 'https://api.example.test');
    expect(await load()).toBe('https://api.example.test');
  });

  it('falls back to the local backend when not configured', async () => {
    vi.stubEnv('NEXT_PUBLIC_API_URL', undefined);
    expect(await load()).toBe('http://localhost:8080');
  });
});
