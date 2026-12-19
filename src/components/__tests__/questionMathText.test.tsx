// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import EssayQuestion from '../EssayQuestion';
import type { QuestionAttemptDto } from '@/types';

afterEach(cleanup);

const TABLE =
  'Juice in ml.\n\n$$\\begin{array}{|l|c|c|} \\hline \\text{pair} & 1 & 2 \\\\ \\hline \\text{machine } X & 65 & 73 \\\\ \\hline \\end{array}$$\n\nThe amount was $60\\text{ ml}$ for machine $X$.';

describe('question text shows typeset maths, never raw LaTeX', () => {
  it('draws a table and inline units instead of printing the source', () => {
    const q = { id: 1, text: TABLE, marks: 2, type: 'ESSAY' } as unknown as QuestionAttemptDto;
    const { container } = render(
      <EssayQuestion question={q} questionNumber={1} paperId={1} onAnswerChange={() => {}} />,
    );
    // KaTeX keeps the source in a hidden MathML annotation for screen readers; only the visible part matters here.
    container.querySelectorAll('annotation, .katex-mathml').forEach((n) => n.remove());
    expect(container.querySelectorAll('.katex').length).toBeGreaterThanOrEqual(3);
    expect(container.textContent).not.toContain('\\begin{array}');
    expect(container.textContent).not.toContain('\\hline');
    expect(container.textContent).toContain('Juice in ml.');
  });
});
