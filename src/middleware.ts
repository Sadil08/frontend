import { NextRequest, NextResponse } from 'next/server';
import { BOOTSTRAP_FORCED_SCRIPT, BOOTSTRAP_SCRIPT } from '@/ui/v2/bootstrap';
import { API_URL } from '@/utils/apiUrl';
import { buildCsp } from '@/utils/csp';

const sha256 = async (text: string) =>
  `sha256-${btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))))}`;

let themeHashes: Promise<string[]> | null = null;

/** AUTH-1: puts the content security policy on every page, with a new nonce each time. Next adds it to its scripts. */
export async function middleware(request: NextRequest) {
  themeHashes ??= Promise.all([sha256(BOOTSTRAP_SCRIPT), sha256(BOOTSTRAP_FORCED_SCRIPT)]);
  const csp = buildCsp({
    nonce: btoa(crypto.randomUUID()),
    hashes: await themeHashes,
    apiUrl: API_URL,
    dev: process.env.NODE_ENV !== 'production',
  });
  const headers = new Headers(request.headers);
  headers.set('content-security-policy', csp);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set('content-security-policy', csp);
  return response;
}

export const config = { matcher: ['/((?!api/|_next/static|_next/image|favicon.ico).*)'] };
