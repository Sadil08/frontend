// Where the backend lives. Empty means "same domain as this page" (/api/... behind the
// reverse proxy), so ?? rather than ||: an empty value must not fall back to localhost.
export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8080';
