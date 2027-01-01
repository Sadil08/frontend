/** Google Analytics: the measurement ID is public (it is in the page of every site that uses it), not a secret. */
export const GA_MEASUREMENT_ID = 'G-Q14JDCGJ7P';
/** Only the live site is measured: staging and local runs never load Analytics or show the banner. */
export const ANALYTICS_HOSTS = ['edifylabs.app', 'www.edifylabs.app', 'ediwell.app', 'www.ediwell.app'];
export const ANALYTICS_CHOICE_KEY = 'analytics-choice';
/** The footer link fires this so the banner opens again. */
export const ANALYTICS_REOPEN_EVENT = 'analytics-choice-reopen';

const PUBLIC = ['/', '/students', '/parents', '/teachers', '/about', '/privacy', '/terms', '/refunds', '/contact', '/pricing', '/bundles', '/guides', '/try'];

/** Only the public pages are measured. Papers, results, notes, accounts and any link that carries a token are not. */
export function isMeasuredPath(path: string): boolean {
  const p = path.length > 1 ? path.replace(/\/+$/, '') : path;
  return PUBLIC.includes(p) || /^\/guides\/[a-z0-9-]+$/.test(p) || /^\/features\/[a-z0-9-]+$/.test(p);
}

/** What Analytics is told about a page: the address without a query string (no tokens, no emails), keeping only utm_* tags. */
export function measuredLocation(origin: string, path: string, search: string): string {
  const keep = new URLSearchParams();
  new URLSearchParams(search).forEach((v, k) => {
    if (/^utm_[a-z_]+$/.test(k)) keep.set(k, v.slice(0, 100));
  });
  const q = keep.toString();
  return `${origin}${path}${q ? `?${q}` : ''}`;
}
