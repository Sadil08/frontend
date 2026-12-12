'use client';

import katex from 'katex';
import 'katex/dist/katex.min.css';
import { splitMath } from './math';

/** Renders text with $...$ segments typeset by KaTeX (htmlAndMathml, so screen readers get MathML). */
export default function MathText({ text, className }: { text: string; className?: string }) {
  return (
    <span className={className} style={{ whiteSpace: 'pre-wrap' }}>
      {splitMath(text).map((seg, i) => {
        if (seg.type === 'text') return <span key={i}>{seg.value}</span>;
        const html = katex.renderToString(seg.value, {
          throwOnError: false,
          output: 'htmlAndMathml',
          displayMode: !!seg.display,
          trust: false,
        });
        // katex output is escaped by katex itself; trust:false disables \href and friends
        return <span key={i} data-math="" dangerouslySetInnerHTML={{ __html: html }} />;
      })}
    </span>
  );
}
