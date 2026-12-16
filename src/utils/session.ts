/**
 * AUTH-1: the session is a cookie the browser keeps and no script can read. What the page keeps is only a note that
 * someone signed in here, so it knows whether to ask the server who that is; it gives no access to anything.
 */

/** Changes at every sign-in, so other tabs hear of it through the `storage` event. */
export const SESSION_KEY = 'edify-session';

/** Sent with every API call. The server ignores the cookie on a change that arrives without it (another site's form). */
export const CLIENT_HEADERS: Record<string, string> = { 'X-Edify-Client': 'web' };

export const isSignedIn = (): boolean => typeof localStorage !== 'undefined' && !!localStorage.getItem(SESSION_KEY);

export function markSignedIn(): void {
  localStorage.removeItem('token'); // kept by versions before AUTH-1
  localStorage.setItem(SESSION_KEY, String(Date.now()));
}

export function markSignedOut(): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.removeItem('token');
  localStorage.removeItem(SESSION_KEY);
}
