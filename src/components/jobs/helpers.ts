import { Job, QuestionResult, ReviewDoubt, ReviewItem, SchemeSource } from '@/types/marking';

export const STEPS = [
  { key: 'READ_ANSWERS', label: 'Reading your answers', hint: 'We read your handwriting and typed answers.' },
  { key: 'REVIEW', label: 'You check what we read', hint: 'You confirm anything we were unsure about.' },
  { key: 'SCHEME', label: 'Preparing the mark scheme', hint: 'We get the marking rules ready.' },
  { key: 'MARK', label: 'Marking your answers', hint: 'Each answer is marked against the scheme.' },
  { key: 'CHECK', label: 'Double-checking the marks', hint: 'We check the totals and flag anything unsure.' },
  { key: 'COACH', label: 'Writing your feedback', hint: 'We pick out what to practise next.' },
] as const;

export type StepStatus = 'done' | 'current' | 'waiting' | 'upcoming' | 'failed';

/** Map a job to a status per step. Uses stepIndex (1-based) first, then the step name. */
export function stepStatuses(job: Pick<Job, 'state' | 'step' | 'stepIndex'>): StepStatus[] {
  if (job.state === 'DONE') return STEPS.map(() => 'done');
  let idx = job.stepIndex ?? 0;
  if (!idx && job.step) idx = STEPS.findIndex((s) => s.key === job.step) + 1;
  if (job.state === 'AWAITING_REVIEW') idx = 2;
  if (job.state === 'QUEUED' && !idx) idx = 1;
  return STEPS.map((_, i) => {
    const n = i + 1;
    if (idx === 0) return 'upcoming';
    if (n < idx) return 'done';
    if (n > idx) return 'upcoming';
    if (job.state === 'FAILED') return 'failed';
    return job.state === 'AWAITING_REVIEW' ? 'waiting' : 'current';
  });
}

export function stepAnnouncement(job: Pick<Job, 'state' | 'step' | 'stepIndex'>): string {
  if (job.state === 'DONE') return 'Your paper is marked.';
  if (job.state === 'FAILED') return 'Marking did not finish.';
  if (job.state === 'AWAITING_REVIEW') return 'Waiting for you to check what we read.';
  const i = stepStatuses(job).findIndex((s) => s === 'current');
  if (i < 0) return 'Waiting to start.';
  return `Step ${i + 1} of ${STEPS.length}: ${STEPS[i].label}.`;
}

/** Items with unresolved doubts first, then more unresolved before fewer; stable otherwise. */
export function sortDoubtsFirst(items: ReviewItem[], resolved: Set<string> = new Set()): ReviewItem[] {
  const open = (it: ReviewItem) => it.doubts.filter((d) => !resolved.has(d.id)).length;
  return items
    .map((it, i) => ({ it, i, n: it.doubts.length === 0 ? 0 : 1, o: open(it) }))
    .sort((a, b) => b.n - a.n || b.o - a.o || a.i - b.i)
    .map((x) => x.it);
}

export function doubtsLeft(items: ReviewItem[], resolved: Set<string>): number {
  return items.reduce((n, it) => n + it.doubts.filter((d) => !resolved.has(d.id)).length, 0);
}

export function doubtsLeftLabel(n: number): string {
  return n === 0 ? 'No doubts left' : n === 1 ? '1 doubt left' : `${n} doubts left`;
}

/** Apply a chosen reading of a doubt to the transcript (replace the first occurrence of the doubtful snippet). */
export function applyDoubtChoice(transcript: string, snippet: string, choice: string): string {
  if (!snippet) return transcript;
  const at = transcript.indexOf(snippet);
  return at < 0 ? transcript : transcript.slice(0, at) + choice + transcript.slice(at + snippet.length);
}

/** Where a doubtful snippet currently sits in a transcript (positions move as other doubts are replaced). */
export interface DoubtSpan {
  start: number;
  end: number;
  /** the text currently occupying [start, end): the original snippet, then the last applied choice */
  text: string;
}
export type DoubtSpans = Record<string, DoubtSpan>;

/**
 * Locate every doubt in the transcript. Backend offsets win when they match the snippet; otherwise the n-th doubt
 * with the same snippet text is mapped to the n-th occurrence of that text, so "?" twice does not hit the first "?" twice.
 */
export function initialSpans(transcript: string, doubts: Pick<ReviewDoubt, 'id' | 'text' | 'start' | 'end'>[]): DoubtSpans {
  const spans: DoubtSpans = {};
  const used = new Set<number>();
  for (const d of doubts) {
    if (!d.text) continue;
    if (typeof d.start === 'number' && typeof d.end === 'number' && transcript.slice(d.start, d.end) === d.text) {
      spans[d.id] = { start: d.start, end: d.end, text: d.text };
      used.add(d.start);
    }
  }
  for (const d of doubts) {
    if (!d.text || spans[d.id]) continue;
    let at = transcript.indexOf(d.text);
    while (at >= 0 && used.has(at)) at = transcript.indexOf(d.text, at + 1);
    if (at >= 0) {
      spans[d.id] = { start: at, end: at + d.text.length, text: d.text };
      used.add(at);
    }
  }
  return spans;
}

/**
 * Put `choice` where the doubt sits (replacing the original snippet, or the previous choice on a re-pick) and
 * shift the other doubts that come after it. If the student edited the transcript and the snippet moved, it is
 * searched again; if it is gone the transcript is returned unchanged with `found: false`.
 */
export function applyChoice(
  transcript: string,
  spans: DoubtSpans,
  doubtId: string,
  choice: string
): { transcript: string; spans: DoubtSpans; found: boolean } {
  const span = spans[doubtId];
  if (!span) return { transcript, spans, found: false };
  let { start, end } = span;
  if (transcript.slice(start, end) !== span.text) {
    const at = span.text ? transcript.indexOf(span.text) : -1;
    if (at < 0) return { transcript, spans, found: false };
    start = at;
    end = at + span.text.length;
  }
  const next = transcript.slice(0, start) + choice + transcript.slice(end);
  const delta = choice.length - (end - start);
  const out: DoubtSpans = {};
  for (const [id, s] of Object.entries(spans)) {
    if (id === doubtId) out[id] = { start, end: start + choice.length, text: choice };
    else if (s.start >= end) out[id] = { ...s, start: s.start + delta, end: s.end + delta };
    else out[id] = s;
  }
  return { transcript: next, spans: out, found: true };
}

/** Every page of an answer: imageUrls, else the single imageUrl, else none (typed answer). */
export function reviewImages(item: Pick<ReviewItem, 'imageUrl' | 'imageUrls'>): string[] {
  const many = (item.imageUrls ?? []).filter(Boolean);
  if (many.length) return many;
  return item.imageUrl ? [item.imageUrl] : [];
}

const trim = (n: number) => (Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100));
export const formatMarks = (awarded: number, max: number) => `${trim(awarded)} / ${trim(max)}`;
export const formatPercent = (p: number) => `${Math.round(p)}%`;

export function scoreSummary(r: { totalAwarded: number; totalAvailable: number; percent: number }) {
  if (!r.totalAvailable) {
    return { marks: 'No marks yet', percent: '', note: 'No answered question was marked, so there is no score to show.' };
  }
  return {
    marks: formatMarks(r.totalAwarded, r.totalAvailable),
    percent: formatPercent(r.percent),
    note: 'The percentage only counts the questions you answered and submitted.',
  };
}

export const schemeSourceLabel = (s: SchemeSource) => (s === 'AI' ? 'AI-written scheme' : 'Official scheme');

const FLAG_TEXT: Record<string, string> = {
  NEEDS_REVIEW: 'Needs a second look: we were not sure about this mark',
  UNCLEAR: 'Part of your answer was unclear',
  NOT_SUBMITTED: 'Not submitted: left out of your total',
};
/** Known flags get plain wording; an unknown one never leaks its raw code to the student. */
export const flagLabel = (f: string) => FLAG_TEXT[f] ?? 'Flagged for a second look';
export const isNotSubmitted = (q: Pick<QuestionResult, 'flags'>) => q.flags.includes('NOT_SUBMITTED');

export const marksLost = (q: Pick<QuestionResult, 'awarded' | 'max'>) => Math.max(0, q.max - q.awarded);

export interface GraphPoint { x: number; y: number }
/** Read points from a 'graph' diagram spec: {points:[[x,y],...]} or {points:[{x,y}]}; null if unusable. */
export function graphPoints(spec: unknown): GraphPoint[] | null {
  const pts = (spec as { points?: unknown })?.points;
  if (!Array.isArray(pts) || pts.length < 2) return null;
  const out: GraphPoint[] = [];
  for (const p of pts) {
    const x = Array.isArray(p) ? Number(p[0]) : Number((p as { x?: unknown })?.x);
    const y = Array.isArray(p) ? Number(p[1]) : Number((p as { y?: unknown })?.y);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    out.push({ x, y });
  }
  return out;
}

/** Scale points into a w x h box (y flipped), returning an SVG polyline `points` string. */
export function polylineFor(pts: GraphPoint[], w: number, h: number, pad = 12): string {
  const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const sx = x1 === x0 ? 1 : (w - 2 * pad) / (x1 - x0);
  const sy = y1 === y0 ? 1 : (h - 2 * pad) / (y1 - y0);
  return pts.map((p) => `${(pad + (p.x - x0) * sx).toFixed(1)},${(h - pad - (p.y - y0) * sy).toFixed(1)}`).join(' ');
}
