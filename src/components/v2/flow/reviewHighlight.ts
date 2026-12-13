import type { DoubtSpans } from '@/components/jobs/helpers';

export interface Segment {
  text: string;
  /** set when this piece is a doubtful reading (underlined with a wavy line until the student resolves it) */
  doubtId?: string;
  resolved?: boolean;
}

/**
 * Split a transcript into plain pieces and doubtful pieces for the preview line. A span whose position went stale (the
 * student edited the text) is searched again; one that is gone is simply not highlighted. Overlaps are skipped.
 */
export function segments(transcript: string, spans: DoubtSpans, resolved: ReadonlySet<string>): Segment[] {
  const found: Array<{ id: string; start: number; end: number }> = [];
  for (const [id, s] of Object.entries(spans)) {
    if (!s.text) continue;
    let start = s.start;
    if (transcript.slice(s.start, s.end) !== s.text) {
      start = transcript.indexOf(s.text);
      if (start < 0) continue;
    }
    found.push({ id, start, end: start + s.text.length });
  }
  found.sort((a, b) => a.start - b.start);
  const out: Segment[] = [];
  let at = 0;
  for (const f of found) {
    if (f.start < at) continue;
    if (f.start > at) out.push({ text: transcript.slice(at, f.start) });
    out.push({ text: transcript.slice(f.start, f.end), doubtId: f.id, resolved: resolved.has(f.id) });
    at = f.end;
  }
  if (at < transcript.length) out.push({ text: transcript.slice(at) });
  return out.length ? out : [{ text: transcript }];
}
