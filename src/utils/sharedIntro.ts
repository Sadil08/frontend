/**
 * Parts of one question (1(a), 1(b)) each repeat the introduction before their own task. Given a part and an earlier
 * part of the same question, returns the paragraphs they begin with in common (the intro) and what is the part's own.
 * Only whole paragraphs count, and only an intro of some substance, so two short stems are never mistaken for one.
 */
export function splitIntro(text: string, earlier: string): { intro: string; rest: string } | null {
  const a = text.split(/\n{2,}/);
  const b = earlier.split(/\n{2,}/);
  let k = 0;
  while (k < a.length - 1 && k < b.length && a[k].trim() === b[k].trim()) k++; // keep at least one paragraph of its own
  if (k === 0) return null;
  const intro = a.slice(0, k).join('\n\n');
  if (intro.trim().length < 40) return null;
  return { intro, rest: a.slice(k).join('\n\n') };
}

/** The leading number of a label: "2(b)" and "2(a)" belong to question "2". */
export const questionNumber = (label: string | undefined): string => (label ?? '').match(/^\s*([0-9]+[A-Za-z]?)/)?.[1] ?? '';
