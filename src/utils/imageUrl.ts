import { API_URL } from '@/utils/apiUrl';

/** A stored question picture: absolute links stay as they are, our own paths are served by the API. */
export function getFullImageUrl(url?: string | null): string {
  if (!url) return '';
  if (url.startsWith('http')) return url;
  return `${API_URL}${url.startsWith('/') ? '' : '/'}${url}`;
}
