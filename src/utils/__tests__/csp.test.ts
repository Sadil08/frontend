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
