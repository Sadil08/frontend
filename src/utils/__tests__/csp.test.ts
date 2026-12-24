import { describe, expect, it } from 'vitest';
import { buildCsp } from '../csp';

describe('buildCsp storage', () => {
  const csp = buildCsp({ nonce: 'n', hashes: [], apiUrl: '', dev: false });
  const directive = (name: string) => csp.split('; ').find((d) => d.startsWith(`${name} `)) ?? '';

  it('lets the browser reach both storage providers for uploads and signed links', () => {
    for (const name of ['connect-src', 'frame-src']) {
      expect(directive(name)).toContain('https://*.supabase.co');
      expect(directive(name)).toContain('https://storage.googleapis.com');
    }
  });

  it('does not open script-src to storage', () => {
    expect(directive('script-src')).not.toContain('googleapis');
  });
});

describe('buildCsp analytics', () => {
  const csp = buildCsp({ nonce: 'n', hashes: [], apiUrl: '', dev: false });
  it('lets Analytics send its data but adds no script host', () => {
    const connect = csp.split('; ').find((d) => d.startsWith('connect-src ')) ?? '';
    expect(connect).toContain('https://*.google-analytics.com');
    expect(connect).toContain('https://*.googletagmanager.com');
    expect(csp.split('; ').find((d) => d.startsWith('script-src '))).not.toContain('googletagmanager');
  });
});
