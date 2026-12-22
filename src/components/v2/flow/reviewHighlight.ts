import type { DoubtSpans } from '@/components/jobs/helpers';
import { splitMath } from '@/components/workspace/math';

export interface RichPiece {
  kind: 'text' | 'math';
  value: string;
  display?: boolean;
  doubtId?: string;
  resolved?: boolean;
}

/**
 * Like segments(), but splits the transcript into plain text and typeset maths first, so a reading can be shown
 * as real maths. A formula that contains a doubtful reading is marked as a whole (a half formula cannot be typeset).
 */
export function richPieces(transcript: string, spans: DoubtSpans, resolved: ReadonlySet<string>): RichPiece[] {
  const doubts = segments(transcript, spans, resolved).filter((s) => s.doubtId && s.text.trim());
  const used = new Set<string>();
  const out: RichPiece[] = [];
  for (const part of splitMath(transcript)) {
    if (part.type === 'math') {
      const d = doubts.find((x) => !used.has(x.doubtId!) && part.value.includes(x.text.trim()));
      if (d) used.add(d.doubtId!);
      out.push({ kind: 'math', value: part.value, display: part.display, doubtId: d?.doubtId, resolved: d?.resolved });
      continue;
    }
    let rest = part.value;
    for (const d of doubts) {
      if (used.has(d.doubtId!)) continue;
      const at = rest.indexOf(d.text);
      if (at < 0) continue;
      used.add(d.doubtId!);
      if (at > 0) out.push({ kind: 'text', value: rest.slice(0, at) });
      out.push({ kind: 'text', value: d.text, doubtId: d.doubtId, resolved: d.resolved });
      rest = rest.slice(at + d.text.length);
    }
    if (rest) out.push({ kind: 'text', value: rest });
  }
  return out;
}

/** A button label or answer that is bare LaTeX (no $ signs) is wrapped so it is typeset. */
export function asMath(s: string): string {
  if (s.includes('$')) return s;
  return /[\\^_{}]/.test(s) ? `$${s}$` : s;
}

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
