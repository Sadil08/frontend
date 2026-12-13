export type MathSegment = { type: 'text' | 'math'; value: string; display?: boolean };

/**
 * Split text into plain and $...$ / $$...$$ maths segments. A backslash-escaped \$ stays a literal dollar.
 * Hand-written scanner on purpose: regex lookbehind is a parse-time SyntaxError on Safari below 16.4 and
 * would take the whole chunk down with it.
 *
 * Single-dollar maths follows the pandoc rule so prices stay text: "$5 and $10" is not maths because the
 * content may not start or end with a space and the closing $ may not be followed by a digit.
 */
export function splitMath(input: string): MathSegment[] {
  const out: MathSegment[] = [];
  const text = (s: string) => s.replace(/\\\$/g, '$');
  let last = 0;
  let i = 0;
  while (i < input.length) {
    if (input[i] !== '$' || input[i - 1] === '\\') {
      i++;
      continue;
    }
    let end = -1; // index just after the closing delimiter
    let value = '';
    let display = false;
    if (input[i + 1] === '$') {
      const j = input.indexOf('$', i + 2);
      if (j > i + 2 && input[j + 1] === '$') {
        end = j + 2;
        value = input.slice(i + 2, j);
        display = true;
      }
    } else {
      let j = i + 1;
      while (j < input.length && input[j] !== '$' && input[j] !== '\n') j++;
      const body = input.slice(i + 1, j);
      if (input[j] === '$' && j > i + 1 && !/^\s/.test(body) && !/\s$/.test(body) && !/\d/.test(input[j + 1] ?? '')) {
        end = j + 1;
        value = body;
      }
    }
    if (end < 0) {
      i++;
      continue;
    }
    if (i > last) out.push({ type: 'text', value: text(input.slice(last, i)) });
    out.push({ type: 'math', value: value.trim(), display });
    last = i = end;
  }
  if (last < input.length) out.push({ type: 'text', value: text(input.slice(last)) });
  return out;
}
