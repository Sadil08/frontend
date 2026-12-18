/**
 * Pairs question papers with their mark schemes by file name, with no AI. Cambridge names such as
 * "9231_s22_qp_13" and "9231_s22_ms_13" and Edexcel "WFM02_01_que_20220119" and "WFM02_01_rms_20220119" match once the
 * role word is taken out. Anything unclear is left unpaired for the admin to see.
 */
export type Role = 'QUESTION_PAPER' | 'MARK_SCHEME';

const MS_WORDS = new Set(['ms', 'rms', 'markscheme', 'markschemes', 'mark', 'scheme', 'schemes', 'answer', 'answers', 'solution', 'solutions', 'sol', 'ans']);
const QP_WORDS = new Set(['qp', 'que', 'question', 'questions', 'questionpaper', 'paper', 'qpaper', 'exam']);

const PAGE_WORD = /^(part|page|pg|p)\d+$/;

const tokens = (name: string) =>
  name
    .toLowerCase()
    .replace(/\.[a-z0-9]{2,4}$/, '')
    .split(/[^a-z0-9]+/)
    .filter(Boolean);

export function roleOf(name: string): Role | null {
  const t = tokens(name);
  if (t.some((x) => MS_WORDS.has(x))) return 'MARK_SCHEME';
  if (t.some((x) => QP_WORDS.has(x))) return 'QUESTION_PAPER';
  return null;
}

/** What is left of the name when the role words are removed: equal for a paper and its scheme. */
export function pairKey(name: string): string {
  return tokens(name)
    .filter((x) => !MS_WORDS.has(x) && !QP_WORDS.has(x) && !PAGE_WORD.test(x)) // "part2", "page3": pages of one paper
    .join(' ');
}

export interface PairedFiles<F> {
  key: string;
  title: string;
  questionPapers: F[];
  markSchemes: F[];
}

export interface PairResult<F> {
  pairs: PairedFiles<F>[];
  /** Files whose name does not say what they are: the admin decides. */
  unknown: F[];
}

/** Several files of one paper (pages) stay together: same key, same role. Files with no role word are unknown. */
export function pairFiles<F extends { name: string }>(files: F[]): PairResult<F> {
  const byKey = new Map<string, PairedFiles<F>>();
  const unknown: F[] = [];
  for (const f of files) {
    const role = roleOf(f.name);
    if (!role) {
      unknown.push(f);
      continue;
    }
    const key = pairKey(f.name);
    let p = byKey.get(key);
    if (!p) {
      p = { key, title: titleOf(f.name), questionPapers: [], markSchemes: [] };
      byKey.set(key, p);
    }
    (role === 'QUESTION_PAPER' ? p.questionPapers : p.markSchemes).push(f);
  }
  return { pairs: [...byKey.values()], unknown };
}

/** A readable title from the key, e.g. "9231 s22 13" becomes "9231 S22 13". */
function titleOf(name: string): string {
  const k = pairKey(name);
  return (k || name.replace(/\.[a-z0-9]{2,4}$/i, '')).replace(/\b([a-z])/g, (c) => c.toUpperCase());
}
