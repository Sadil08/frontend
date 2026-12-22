'use client';

import { memo } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import { autoMath, splitMath } from './math';

const cache = new Map<string, string>();
function render(value: string, display: boolean): string {
  const key = `${display ? 'D' : 'I'}:${value}`;
  let html = cache.get(key);
  if (html === undefined) {
    html = katex.renderToString(value, {
      throwOnError: false,
      output: 'htmlAndMathml',
      displayMode: display,
      trust: false,
      // bounded work for hostile or accidental input (self-DoS only, but cheap to prevent)
      maxSize: 30,
      maxExpand: 1000,
    });
    if (cache.size > 500) cache.clear();
    cache.set(key, html);
  }
  return html;
}

/** Renders text with $...$ segments typeset by KaTeX (htmlAndMathml, so screen readers get MathML). Each formula is rendered once, not on every keystroke. */
function MathText({ text, className }: { text: string; className?: string }) {
  return (
    <span className={className} style={{ whiteSpace: 'pre-wrap' }}>
      {splitMath(autoMath(text)).map((seg, i) => {
        if (seg.type === 'text') return <span key={i}>{seg.value}</span>;
        // katex output is escaped by katex itself; trust:false disables \href and friends
        return <span key={i} data-math="" style={seg.display ? { display: 'block', maxWidth: '100%', overflowX: 'auto', overflowY: 'hidden' } : undefined} dangerouslySetInnerHTML={{ __html: render(seg.value, !!seg.display) }} />;
      })}
    </span>
  );
}
export default memo(MathText);
