// @vitest-environment jsdom
import { createHash } from 'node:crypto';
import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import apiClient from '@/utils/apiClient';
import { isSignedIn, markSignedIn, markSignedOut, SESSION_KEY } from '@/utils/session';
import { buildCsp } from '@/utils/csp';
import { middleware } from '@/middleware';
import { BOOTSTRAP_SCRIPT } from '@/ui/v2/bootstrap';

beforeEach(() => localStorage.clear());

describe('the session (AUTH-1)', () => {
  it('keeps no token in the browser, only a note that someone signed in', () => {
    localStorage.setItem('token', 'left over from before');
    expect(isSignedIn()).toBe(false);
    markSignedIn();
    expect(isSignedIn()).toBe(true);
    expect(localStorage.getItem('token')).toBeNull();
    expect(localStorage.getItem(SESSION_KEY)).toMatch(/^\d+$/);
    markSignedOut();
    expect(isSignedIn()).toBe(false);
  });

  it('sends the cookie and says the call is from our pages, never an Authorization header', async () => {
    localStorage.setItem('token', 'left over');
    const adapter = vi.fn(async (config) => ({ data: {}, status: 200, statusText: 'OK', headers: {}, config }));
    await apiClient.post('/api/x', {}, { adapter });
    const sent = adapter.mock.calls[0][0];
    expect(sent.withCredentials).toBe(true);
    expect(sent.headers['X-Edify-Client']).toBe('web');
    expect(sent.headers.Authorization).toBeUndefined();
  });
});

const directive = (csp: string, name: string) => csp.split('; ').find((d) => d.startsWith(`${name} `)) ?? '';

describe('which scripts a page may run', () => {
  const csp = buildCsp({ nonce: 'abc', hashes: ['sha256-xyz'], apiUrl: 'https://api.example.test/base', dev: false });

  it('only ours: by nonce or hash, with no inline or eval', () => {
    const scripts = directive(csp, 'script-src');
    expect(scripts).toContain("'nonce-abc'");
    expect(scripts).toContain("'sha256-xyz'");
    expect(scripts).toContain("'strict-dynamic'");
    expect(scripts).not.toMatch(/unsafe-inline|unsafe-eval|https:(\s|$)/);
    expect(directive(csp, 'object-src')).toBe("object-src 'none'");
    expect(directive(csp, 'base-uri')).toBe("base-uri 'self'");
    expect(directive(csp, 'frame-ancestors')).toBe("frame-ancestors 'none'");
  });

  it('still reaches the API, storage, Google sign-in, videos and the payment page', () => {
    expect(directive(csp, 'connect-src')).toContain('https://api.example.test');
    expect(directive(csp, 'connect-src')).toContain('https://*.supabase.co');
    expect(directive(csp, 'frame-src')).toContain('https://accounts.google.com/gsi/');
    expect(directive(csp, 'frame-src')).toContain('https://www.youtube-nocookie.com');
    expect(directive(csp, 'form-action')).toContain('https://www.payhere.lk');
  });

  it('is set on every page with a fresh nonce, allowing the theme script by its hash', async () => {
    const first = await middleware(new NextRequest('http://localhost:3000/'));
    const second = await middleware(new NextRequest('http://localhost:3000/'));
    const header = first.headers.get('content-security-policy')!;
    expect(header).toContain(`'sha256-${createHash('sha256').update(BOOTSTRAP_SCRIPT).digest('base64')}'`);
    expect(header.match(/'nonce-([^']+)'/)![1]).not.toBe(second.headers.get('content-security-policy')!.match(/'nonce-([^']+)'/)![1]);
  });
});
