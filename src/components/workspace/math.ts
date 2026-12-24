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

const STRONG = /[\\^_{}]/;
const WEAK = /^[0-9.,:;=+\-*/()'<>[\]|!≤≥×÷±]+$|^[A-Za-z][.,;:)]?$/;

/**
 * The marking text often holds bare LaTeX with no $ signs ("\sum x^2 = 42261"). Wrap each run of maths-looking
 * tokens in $...$ so it is typeset, and leave the words around it alone. Text that already has $ is left as it is.
 */
export function autoMath(input: string): string {
  if (input.includes('$') || !STRONG.test(input)) return input;
  // A whole \begin{matrix}...\end{matrix} block (rows, & and \\ inside) is one formula, whatever is in it.
  const env = /\\begin\{([A-Za-z]+\*?)\}[\s\S]*?\\end\{\1\}/g;
  let out = '';
  let last = 0;
  for (let m = env.exec(input); m; m = env.exec(input)) {
    out += autoMathRuns(input.slice(last, m.index)) + `$${m[0]}$`;
    last = m.index + m[0].length;
  }
  return last === 0 ? autoMathRuns(input) : out + autoMathRuns(input.slice(last));
}

function autoMathRuns(input: string): string {
  if (!STRONG.test(input)) return input;
  // tokens are words and single whitespace characters; whitespace inside {} stays inside its token
  const tokens: string[] = [];
  let cur = '';
  let depth = 0;
  for (const ch of input) {
    if (ch === '{') depth++;
    if (ch === '}') depth = Math.max(0, depth - 1);
    if (/\s/.test(ch) && depth === 0) {
      if (cur) tokens.push(cur);
      tokens.push(ch);
      cur = '';
    } else cur += ch;
  }
  if (cur) tokens.push(cur);
  const kind = (t: string) => (/^\s$/.test(t) ? 'space' : STRONG.test(t) ? 'strong' : WEAK.test(t) ? 'weak' : 'word');
  // group the tokens: a run is strong/weak tokens joined by single spaces, and it needs at least one strong token
  const parts: string[] = [];
  let i = 0;
  while (i < tokens.length) {
    const k = kind(tokens[i]);
    if (k !== 'strong' && k !== 'weak') {
      parts.push(tokens[i++]);
      continue;
    }
    let end = i;
    let j = i + 1;
    while (j < tokens.length) {
      const kj = kind(tokens[j]);
      if (kj === 'strong' || kj === 'weak') end = j;
      else if (kj === 'space' && j + 1 < tokens.length && ['strong', 'weak'].includes(kind(tokens[j + 1]))) {
        // a space between two maths tokens: keep going
      } else break;
      j++;
    }
    const run = tokens.slice(i, end + 1);
    if (!run.some((t) => kind(t) === 'strong')) parts.push(run.join(''));
    else {
      let body = run.join('');
      const m = /[.,;:]+$/.exec(body);
      const tail = m ? m[0] : '';
      body = body.slice(0, body.length - tail.length);
      parts.push(`$${body}$${tail}`);
    }
    i = end + 1;
  }
  return parts.join('');
}
