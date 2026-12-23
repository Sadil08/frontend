/**
 * The server sends times as UTC but without a zone ("2026-12-23T02:46:43.241416"). A browser reads that as local
 * time, so in Sri Lanka (UTC+5:30) everything looks five and a half hours older. This reads it as UTC.
 * Strings that already carry a zone, and plain dates, are left as they are.
 */
export function serverDate(iso: string): Date {
  const hasTime = /T\d{2}:\d{2}/.test(iso);
  const hasZone = /(Z|[+-]\d{2}:?\d{2})$/i.test(iso);
  return new Date(hasTime && !hasZone ? `${iso}Z` : iso);
}

export function serverMs(iso: string): number {
  return serverDate(iso).getTime();
}
