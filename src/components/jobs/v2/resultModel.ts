import type { JobResult, QuestionResult } from '@/types/marking';
import { formatMarks, isNotSubmitted } from '../helpers';

/**
 * Pure logic behind the v2 result screen. The API gives scheme lines ("M1 differentiates correctly") and reasons per
 * question, not a per-line verdict, so this module works out which lines were earned and says honestly when it only
 * inferred it from the order of the lines.
 */

export type LineKind = 'M' | 'A' | 'B' | 'C';
export type LineState = 'awarded' | 'lost';

export interface SchemeLine {
  text: string;
  /** "M1", "A1", "B2"; null when the line has no printed code */
  code: string | null;
  kind: LineKind | null;
  marks: number;
  state: LineState;
}

export type LineSource = 'reasons' | 'order';
export interface QuestionLines {
  lines: SchemeLine[];
  /** 'reasons': each line was matched to a reason; 'order': inferred from the order of the lines; null: not mappable */
  source: LineSource | null;
}

const CODE_RE = /^\s*([MABC])([0-9]{1,2})\b[\s:.-]*(.*)$/i;
const LOST_RE = /\b(lost|missed|missing|not (?:earned|awarded|gained|achieved)|no mark|not met|incorrect|wrong|fail(?:ed)?|0 marks?)\b/i;
const WON_RE = /\b(earned|awarded|gained|achieved|correct|well done|met|full marks?)\b/i;

export function parseSchemeLine(raw: string): Omit<SchemeLine, 'state'> {
  const m = CODE_RE.exec(raw);
  if (!m) return { text: raw.trim(), code: null, kind: null, marks: 1 };
  const kind = m[1].toUpperCase() as LineKind;
  const marks = Math.max(1, parseInt(m[2], 10));
  return { text: (m[3] || raw).trim(), code: `${kind}${m[2]}`, kind, marks };
}

/** Earned or lost, read from the reason's wording; when both kinds of word appear the earlier one wins. */
export function verdictOf(reason: string): LineState | null {
  const lost = LOST_RE.exec(reason);
  const won = WON_RE.exec(reason);
  if (!lost && !won) return null;
  if (lost && won) return lost.index < won.index ? 'lost' : 'awarded';
  return lost ? 'lost' : 'awarded';
}

/** Reasons that start with a given code ("M1 earned: ..."), in order. */
function reasonsFor(code: string, reasons: string[]): string[] {
  return reasons.filter((r) => r.trim().toUpperCase().startsWith(code.toUpperCase()) && !/^[0-9]/.test(r.trim().slice(code.length, code.length + 1)));
}

export function resolveLines(q: Pick<QuestionResult, 'awarded' | 'max' | 'reasons' | 'schemeLines'>): QuestionLines {
  const parsed = q.schemeLines.map(parseSchemeLine);
  const total = parsed.reduce((n, l) => n + l.marks, 0);
  // the lines must add up to the question's marks, otherwise any per-line story would be a guess
  if (!parsed.length || parsed.some((l) => !l.code) || total !== q.max) return { lines: [], source: null };

  const used = new Map<string, number>();
  const fromReasons: LineState[] = [];
  let ok = true;
  for (const l of parsed) {
    const pool = reasonsFor(l.code as string, q.reasons);
    const n = used.get(l.code as string) ?? 0;
    used.set(l.code as string, n + 1);
    const r = pool[n];
    if (!r) {
      ok = false;
      break;
    }
    const verdict = verdictOf(r);
    if (!verdict) {
      ok = false; // silent wording
      break;
    }
    fromReasons.push(verdict);
  }
  if (ok) {
    const got = parsed.reduce((n, l, i) => n + (fromReasons[i] === 'awarded' ? l.marks : 0), 0);
    if (Math.abs(got - q.awarded) < 1e-6) return { lines: parsed.map((l, i) => ({ ...l, state: fromReasons[i] })), source: 'reasons' };
  }

  // fall back: award lines in order until the awarded marks are used up exactly
  let left = q.awarded;
  const byOrder: SchemeLine[] = [];
  for (const l of parsed) {
    if (left + 1e-9 >= l.marks) {
      left -= l.marks;
      byOrder.push({ ...l, state: 'awarded' });
    } else byOrder.push({ ...l, state: 'lost' });
  }
  if (Math.abs(left) > 1e-6) return { lines: [], source: null };
  return { lines: byOrder, source: 'order' };
}

export type QuestionStatus = 'not-submitted' | 'full' | 'partial' | 'none';
export function questionStatus(q: Pick<QuestionResult, 'awarded' | 'max' | 'flags'>): QuestionStatus {
  if (isNotSubmitted(q)) return 'not-submitted';
  if (q.awarded >= q.max) return 'full';
  return q.awarded > 0 ? 'partial' : 'none';
}

export const STATUS_WORD: Record<QuestionStatus, string> = {
  'not-submitted': 'Not submitted',
  full: 'Full marks',
  partial: 'Marks lost',
  none: 'No marks',
};

const INFO_FLAGS: Record<string, string> = {
  ALTERNATIVE_METHOD: 'Marked as a valid alternative method',
  ERROR_CARRIED_FORWARD: 'An earlier error was carried forward, so later marks follow from it',
  MARKS_CLAMPED: 'The marks were adjusted to fit the question total',
  NO_SCHEME: 'There was no scheme line for this question',
};
const REVIEW_FLAGS: Record<string, string> = {
  NEEDS_REVIEW: 'Needs a second look: we were not sure about this mark',
  LOW_CONFIDENCE: 'Needs a second look: we were not sure about this mark',
  FULL_MARKS_LOW_CONFIDENCE: 'Full marks, but we were not fully sure: worth a second look',
  UNCLEAR_READING: 'Part of your answer was unclear to read',
  UNCLEAR: 'Part of your answer was unclear to read',
  POSSIBLE_INJECTION: 'Flagged for a second look',
  EMPTY_ANSWER_MARKS: 'Flagged for a second look',
};
export type FlagKind = 'review' | 'info';
export interface FlagNote {
  code: string;
  kind: FlagKind;
  text: string;
}
/** Plain words for every flag except NOT_SUBMITTED (that is a status, not a note). Unknown codes never leak to the student. */
export function flagNotes(flags: string[]): FlagNote[] {
  return flags
    .filter((f) => f !== 'NOT_SUBMITTED')
    .map((f) => (f in INFO_FLAGS ? { code: f, kind: 'info' as const, text: INFO_FLAGS[f] } : { code: f, kind: 'review' as const, text: REVIEW_FLAGS[f] ?? 'Flagged for a second look' }));
}
export const needsReview = (q: Pick<QuestionResult, 'flags'>) => flagNotes(q.flags).some((n) => n.kind === 'review');

export type PageState = 'full' | 'partial' | 'none' | 'empty';
/** What the page is as a whole: nothing submitted, every submitted mark won, some lost, or nothing won. */
export function resultState(r: Pick<JobResult, 'perQuestion' | 'totalAvailable' | 'totalAwarded'>): PageState {
  if (!r.totalAvailable) return 'empty';
  if (r.totalAwarded >= r.totalAvailable) return 'full';
  return r.totalAwarded > 0 ? 'partial' : 'none';
}

export function reviewCount(r: Pick<JobResult, 'perQuestion'>): number {
  return r.perQuestion.filter((q) => !isNotSubmitted(q) && needsReview(q)).length;
}
export const notSubmittedCount = (r: Pick<JobResult, 'perQuestion'>) => r.perQuestion.filter(isNotSubmitted).length;

export interface SplitPart {
  kind: 'method' | 'accuracy' | 'independent';
  label: string;
  awarded: number;
  available: number;
}
export interface MarkSplit {
  parts: SplitPart[];
  /** true when at least one question's lines were inferred from their order */
  estimated: boolean;
  /** marks that could not be attributed to a code (so the parts do not add up to the total) */
  unattributed: number;
}

const KIND_GROUP: Record<LineKind, SplitPart['kind']> = { M: 'method', A: 'accuracy', B: 'independent', C: 'independent' };
const KIND_LABEL: Record<SplitPart['kind'], string> = { method: 'Method', accuracy: 'Accuracy', independent: 'Independent' };

/** Method / Accuracy / Independent marks over the submitted questions whose lines could be mapped; null when none could. */
export function markSplit(r: Pick<JobResult, 'perQuestion'>): MarkSplit | null {
  const acc: Record<SplitPart['kind'], { a: number; v: number }> = { method: { a: 0, v: 0 }, accuracy: { a: 0, v: 0 }, independent: { a: 0, v: 0 } };
  let estimated = false;
  let mapped = 0;
  let unattributed = 0;
  for (const q of r.perQuestion) {
    if (isNotSubmitted(q)) continue;
    const { lines, source } = resolveLines(q);
    if (!source) {
      unattributed += q.max;
      continue;
    }
    mapped++;
    if (source === 'order') estimated = true;
    for (const l of lines) {
      const g = acc[KIND_GROUP[l.kind as LineKind]];
      g.v += l.marks;
      if (l.state === 'awarded') g.a += l.marks;
    }
  }
  if (!mapped) return null;
  const parts = (Object.keys(acc) as SplitPart['kind'][])
    .filter((k) => acc[k].v > 0)
    .map((k) => ({ kind: k, label: KIND_LABEL[k], awarded: acc[k].a, available: acc[k].v }));
  return { parts, estimated, unattributed };
}

export const splitText = (p: SplitPart) => `${p.label} ${formatMarks(p.awarded, p.available)}`;

/** Spoken name of a question tile / row: "Question 2(a): 2 out of 5 marks, marks lost" */
export function questionAriaLabel(q: QuestionResult): string {
  const st = questionStatus(q);
  if (st === 'not-submitted') return `Question ${q.label}: not submitted, left out of your total`;
  const rev = needsReview(q) ? ', needs a second look' : '';
  return `Question ${q.label}: ${trim(q.awarded)} out of ${trim(q.max)} marks, ${STATUS_WORD[st].toLowerCase()}${rev}`;
}
const trim = (n: number) => (Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100));

/** First question worth looking at: one that lost marks, else one needing review, else the first. */
export function defaultSelection(r: Pick<JobResult, 'perQuestion'>): string | null {
  const q = r.perQuestion.find((x) => questionStatus(x) === 'partial' || questionStatus(x) === 'none') ?? r.perQuestion.find((x) => needsReview(x)) ?? r.perQuestion[0];
  return q ? q.questionId : null;
}

/** Count-up for the score on first view: eases out, ends exactly on the target, never overshoots. */
export function countUpValue(elapsedMs: number, durationMs: number, target: number): number {
  if (durationMs <= 0 || elapsedMs >= durationMs) return target;
  if (elapsedMs <= 0) return 0;
  const t = elapsedMs / durationMs;
  const eased = 1 - Math.pow(1 - t, 3);
  const v = target * eased;
  return Math.round(v * 100) / 100;
}
export const COUNT_UP_MS = 800;

export const SEEN_KEY = (jobId: string) => `edify.result.seen.${jobId}`;

/** First sentence of the feedback, for the one margin note beside a question (the full text is in the why-panel). */
export function firstSentence(text: string | null | undefined, max = 140): string {
  const t = (text ?? '').replace(/\s+/g, ' ').trim();
  if (!t) return '';
  const m = /^(.+?[.!?])(\s|$)/.exec(t);
  const s = m ? m[1] : t;
  return s.length > max ? `${s.slice(0, max - 1).trimEnd()}\u2026` : s;
}

export interface PlacedMark {
  /** index into the question's reasons; also the React key */
  reason: number;
  code: string | null;
  state: LineState;
  /** the reason's own wording, for the button's label */
  text: string;
  line: number;
  image?: number;
  box?: [number, number, number, number];
}

/**
 * The marks that say where in the student's work they were earned or lost. A reason whose wording has no clear verdict
 * is left out (the list under the work still carries it), because a tick on a doubtful reason would be a guess.
 */
/** A mark that was lost is named by the mark it was (B1), not by the 0 the marker writes for none gained (B0). */
function markCode(letter: string, digits: string, state: LineState): string {
  const n = state === 'lost' && /^0+$/.test(digits) ? '1' : digits;
  return `${letter.toUpperCase()}${n}`;
}

export function placedMarks(q: Pick<QuestionResult, 'reasons' | 'placements'>): PlacedMark[] {
  const out: PlacedMark[] = [];
  for (const p of q.placements ?? []) {
    const reason = q.reasons[p.reason];
    if (!reason) continue;
    const state = verdictOf(reason);
    if (!state) continue;
    const m = CODE_RE.exec(reason);
    out.push({
      reason: p.reason,
      code: m ? markCode(m[1], m[2], state) : null,
      state,
      text: (m ? m[3] || reason : reason).trim(),
      line: p.line,
      image: p.image,
      box: p.box && p.box.length === 4 ? p.box : undefined,
    });
  }
  return out;
}
