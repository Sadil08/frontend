/**
 * The same public endpoints, read while the page is built on the server, so search engines get real text. Gives null
 * when the server cannot reach the API; the browser then loads it as usual.
 */
export async function serverFetch<T>(path: string): Promise<T | null> {
  const base = process.env.INTERNAL_API_URL || process.env.NEXT_PUBLIC_API_URL || (process.env.NODE_ENV === 'production' ? 'http://backend:8080' : 'http://localhost:8080');
  try {
    const res = await fetch(`${base}${path}`, { cache: 'no-store', signal: AbortSignal.timeout(2000) });
    return res.ok ? ((await res.json()) as T) : null;
  } catch {
    return null;
  }
}
