import type { Mistake, MistakeTag } from '@/types/marking';

/**
 * Pure logic for the v2 notebook. The API stores the mistake as a snapshot and has no "fixed" state, so which entries
 * the student has fixed is kept on this device (localStorage) and the "marks recovered" meter is computed from it.
 */

export const FIXED_KEY = 'edify.notebook.fixed';

export const TAG_LABEL: Record<MistakeTag, string> = { CARELESS: 'Careless', CONCEPT: 'Concept', METHOD: 'Method', TIME: 'Time' };
export const TAG_ORDER: MistakeTag[] = ['CARELESS', 'CONCEPT', 'METHOD', 'TIME'];

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function readFixed(storage: StorageLike | undefined): Set<string> {
  try {
    const raw = storage?.getItem(FIXED_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(arr) ? arr.filter((x): x is string => typeof x === 'string') : []);
  } catch {
    return new Set();
  }
}

export function writeFixed(storage: StorageLike | undefined, ids: Set<string>): void {
  try {
    storage?.setItem(FIXED_KEY, JSON.stringify([...ids].slice(-2000)));
  } catch {
    /* storage unavailable: fixed marks just do not persist */
  }
}

export const marksLost = (m: Pick<Mistake, 'awarded' | 'max'>) => Math.max(0, m.max - m.awarded);

export interface Recovered {
  /** marks lost over all entries */
  lost: number;
  /** marks lost on entries marked fixed */
  recovered: number;
  entries: number;
  fixed: number;
  /** 0..100 */
  percent: number;
  allFixed: boolean;
}

export function recoveredSummary(list: Pick<Mistake, 'id' | 'awarded' | 'max'>[], fixed: Set<string>): Recovered {
  let lost = 0;
  let recovered = 0;
  let nFixed = 0;
  for (const m of list) {
    const l = Math.max(0, m.max - m.awarded);
    lost += l;
    if (fixed.has(m.id)) {
      recovered += l;
      nFixed++;
    }
  }
  return { lost, recovered, entries: list.length, fixed: nFixed, percent: lost ? Math.round((100 * recovered) / lost) : 0, allFixed: list.length > 0 && nFixed === list.length };
}

export interface TopicFilter {
  key: string;
  subject: string;
  topic: string;
  count: number;
}
const topicKey = (subject: string, topic: string) => `${subject}/${topic}`;

/** Topic chips from the entries themselves, most entries first. */
export function topicFilters(list: Pick<Mistake, 'subject' | 'topic'>[]): TopicFilter[] {
  const m = new Map<string, TopicFilter>();
  for (const x of list) {
    const key = topicKey(x.subject, x.topic);
    const cur = m.get(key);
    if (cur) cur.count++;
    else m.set(key, { key, subject: x.subject, topic: x.topic, count: 1 });
  }
  return [...m.values()].sort((a, b) => b.count - a.count || a.topic.localeCompare(b.topic));
}

export type StatusFilter = 'open' | 'fixed' | 'all';
export interface Filters {
  topic: string | null;
  tag: MistakeTag | null;
  status: StatusFilter;
}
export const NO_FILTERS: Filters = { topic: null, tag: null, status: 'open' };

export function applyFilters(list: Mistake[], f: Filters, fixed: Set<string>): Mistake[] {
  return list.filter(
    (m) =>
      (f.topic === null || topicKey(m.subject, m.topic) === f.topic) &&
      (f.tag === null || m.tag === f.tag) &&
      (f.status === 'all' || (f.status === 'fixed') === fixed.has(m.id)),
  );
}

/** True when the filters hide something the student could otherwise see (so the empty state says "no match", not "empty"). */
export const isFiltered = (f: Filters) => f.topic !== null || f.tag !== null;

export type EmptyKind = 'none-saved' | 'all-fixed' | 'no-match';
/** Which empty state to show for the current filters, or null when there is something to show. */
export function emptyKind(all: Mistake[], shown: Mistake[], f: Filters, fixed: Set<string>): EmptyKind | null {
  if (shown.length > 0) return null;
  if (all.length === 0) return 'none-saved';
  if (isFiltered(f)) return 'no-match';
  if (f.status === 'open' && all.every((m) => fixed.has(m.id))) return 'all-fixed';
  return 'no-match';
}

/** Names the lost marks for a screen reader: "3 marks lost, 2 out of 5" */
export function lostLabel(m: Pick<Mistake, 'awarded' | 'max'>): string {
  const l = marksLost(m);
  return `${trim(l)} ${l === 1 ? 'mark' : 'marks'} lost, ${trim(m.awarded)} out of ${trim(m.max)}`;
}
const trim = (n: number) => (Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100));

/** Crosses to draw for the lost marks: at most `cap`, the rest is spoken as text. */
export function crossCount(lost: number, cap = 5): number {
  return Math.max(0, Math.min(cap, Math.ceil(lost)));
}
