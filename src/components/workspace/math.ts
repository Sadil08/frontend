export type MathSegment = { type: 'text' | 'math'; value: string; display?: boolean };

/** Split text into plain and $...$ / $$...$$ maths segments. A backslash-escaped \$ stays a literal dollar. */
export function splitMath(input: string): MathSegment[] {
  const out: MathSegment[] = [];
  const re = /(?<!\\)\$\$([^$]+?)\$\$|(?<!\\)\$([^$\n]+?)\$/g;
  let last = 0;
  let m: RegExpExecArray | null;
  const text = (s: string) => s.replace(/\\\$/g, '$');
  while ((m = re.exec(input))) {
    if (m.index > last) out.push({ type: 'text', value: text(input.slice(last, m.index)) });
    out.push({ type: 'math', value: (m[1] ?? m[2]).trim(), display: m[1] !== undefined });
    last = m.index + m[0].length;
  }
  if (last < input.length) out.push({ type: 'text', value: text(input.slice(last)) });
  return out;
}
