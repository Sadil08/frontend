/**
 * The marked example on the landing page. A static fixture, written by us for this page: the question is original
 * (it is not taken from any exam paper) and the working is typed example working, not a real student. Everything that
 * identifies it as an example lives here, so the page can never show it unlabelled.
 *
 * Marks follow the conventions in the product's own output: M = method, A = accuracy, one mark each.
 * markedExample.test.ts checks the arithmetic of the maths and that the totals add up.
 */
export type ExampleMarkState = 'awarded' | 'lost';

export interface ExampleMark {
  /** e.g. "M1", "A0" */
  code: string;
  state: ExampleMarkState;
  /** the scheme line this mark points to */
  schemeLine: string;
  /** plain-English reason, shown in the tap-to-explain sheet */
  why: string;
}

export interface ExampleLine {
  id: string;
  /** what the student wrote, as the reader transcribed it */
  text: string;
  marks: ExampleMark[];
  /** for a lost mark: the part of `text` the examiner circles, with the text on either side of it */
  circle?: { before: string; circled: string; after: string };
}

const SQ = '²';
const CU = '³';
const MINUS = '−';

export const MARKED_EXAMPLE = {
  label: 'Example',
  note: 'An example we wrote for this page. The question is our own and is not taken from any exam paper.',
  question: `The curve C has equation y = 2x${CU} ${MINUS} 9x${SQ} + 12x. Find the x-coordinates of the stationary points of C.`,
  lines: [
    {
      id: 'l1',
      text: `dy/dx = 6x${SQ} ${MINUS} 18x + 12`,
      marks: [
        {
          code: 'M1',
          state: 'awarded',
          schemeLine: 'Differentiates: at least one power reduced by 1',
          why: 'You differentiated term by term and brought each power down by one. That earns the method mark.',
        },
        {
          code: 'A1',
          state: 'awarded',
          schemeLine: `Correct derivative: 6x${SQ} ${MINUS} 18x + 12`,
          why: 'All three terms are right, so the accuracy mark goes with the method mark.',
        },
      ],
    },
    {
      id: 'l2',
      text: `6x${SQ} ${MINUS} 18x + 12 = 0, so x${SQ} ${MINUS} 3x + 2 = 0`,
      marks: [
        {
          code: 'M1',
          state: 'awarded',
          schemeLine: 'Sets dy/dx = 0 and simplifies to a quadratic',
          why: 'Stationary points are where the gradient is zero. You set it to zero and divided through by 6 correctly.',
        },
      ],
    },
    {
      id: 'l3',
      text: `(x ${MINUS} 1)(x + 2) = 0, so x = 1 or x = ${MINUS}2`,
      circle: { before: `(x ${MINUS} 1)`, circled: '(x + 2)', after: ` = 0, so x = 1 or x = ${MINUS}2` },
      marks: [
        {
          code: 'A0',
          state: 'lost',
          schemeLine: 'x = 1 and x = 2',
          why: `The factors should multiply back to x${SQ} ${MINUS} 3x + 2. (x ${MINUS} 1)(x + 2) gives x${SQ} + x ${MINUS} 2, so the second root is 2, not ${MINUS}2.`,
        },
      ],
    },
  ] satisfies ExampleLine[],
  marginNote: 'Expand your brackets to check. Your method was right, so you keep the M marks and lose only the last A mark.',
  fix: `(x ${MINUS} 1)(x ${MINUS} 2) = x${SQ} ${MINUS} 3x + 2, so x = 1 or x = 2.`,
  /** the "what we read" step that comes before marking */
  read: {
    heading: 'What we read from your page',
    text: `dy/dx = 6x${SQ} ${MINUS} 18x + 12`,
    doubt: 'Is this “18x” or “13x”? Check it before it is marked.',
  },
};

/** Totals that follow from the marks above, so the page never states a score that does not add up. */
export function exampleTotals(): { awarded: number; available: number } {
  let awarded = 0;
  let available = 0;
  for (const l of MARKED_EXAMPLE.lines) {
    for (const m of l.marks) {
      available += 1;
      if (m.state === 'awarded') awarded += 1;
    }
  }
  return { awarded, available };
}
