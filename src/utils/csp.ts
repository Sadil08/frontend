/**
 * AUTH-1: what a page may load and run. Scripts run only if this server put them there (a nonce, new on every
 * request, or the hash of one of our fixed theme scripts); whatever those scripts load is trusted in turn
 * ('strict-dynamic'), which covers the app's chunks and the Google sign-in button.
 */
export function buildCsp({ nonce, hashes, apiUrl, dev }: { nonce: string; hashes: string[]; apiUrl: string; dev: boolean }): string {
  const api = /^https?:\/\//.test(apiUrl) ? [new URL(apiUrl).origin] : []; // empty: the API is on this address
  const storage = ['https://*.supabase.co', 'https://storage.googleapis.com']; // uploads and uploaded papers: Supabase or Google Cloud Storage
  const google = 'https://accounts.google.com/gsi/';
  const analytics = ['https://*.google-analytics.com', 'https://*.analytics.google.com', 'https://*.googletagmanager.com']; // Analytics, only loaded after a visitor says yes
  const turnstile = 'https://challenges.cloudflare.com'; // the captcha: its script, its frame, its check
  const policy: Record<string, string[]> = {
    'default-src': ["'self'"],
    'script-src': ["'self'", `'nonce-${nonce}'`, ...hashes.map((h) => `'${h}'`), "'strict-dynamic'", turnstile, ...(dev ? ["'unsafe-eval'"] : [])],
    // styles stay inline-friendly: the maths renderer and the component library write style attributes
    'style-src': ["'self'", "'unsafe-inline'", `${google}style`],
    'img-src': ["'self'", 'data:', 'blob:', 'https:', ...api],
    'media-src': ["'self'", 'data:', 'blob:', 'https:', ...api],
    'font-src': ["'self'", 'data:'],
    'connect-src': ["'self'", ...api, ...storage, google, turnstile, ...analytics, ...(dev ? ['ws:'] : [])],
    'frame-src': ["'self'", 'blob:', ...api, ...storage, google, turnstile, 'https://www.youtube.com', 'https://www.youtube-nocookie.com'],
    'worker-src': ["'self'", 'blob:'],
    'form-action': ["'self'", 'https://www.payhere.lk', 'https://sandbox.payhere.lk'],
    'object-src': ["'none'"],
    'base-uri': ["'self'"],
    'frame-ancestors': ["'none'"],
  };
  return Object.entries(policy)
    .map(([name, values]) => `${name} ${values.join(' ')}`)
    .join('; ');
}
