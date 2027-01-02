'use client';

import Link from 'next/link';
import { useState } from 'react';

/** What is really there today. Change a status only when the thing behind it is live. */
export const EXAMS = [
  { name: 'Cambridge', status: 'Ready', href: '/bundles', line: 'Cambridge maths past papers are ready to be marked, and there is a free sample lesson.' },
  { name: 'Edexcel', status: 'Ready', href: '/bundles', line: 'Pearson Edexcel maths past papers are ready to be marked, and there is a free sample lesson.' },
  { name: 'SAT', status: 'Sample lesson', href: '/lessons/sat-linear-equations', line: 'One free SAT Math sample lesson so far. SAT past papers and marking are not available.' },
  { name: 'ACCA', status: 'Sample lesson', href: '/lessons/acca-double-entry', line: 'One free accounting sample lesson so far. ACCA past papers and marking are not available.' },
  { name: 'AQA', status: 'Coming', href: null, line: 'AQA is not ready yet.' },
  { name: 'University', status: 'Coming', href: null, line: 'University courses are not ready yet.' },
] as const;

type Exam = (typeof EXAMS)[number];
const tell = (exam: string) => (window as Window & { gtag?: (...a: unknown[]) => void }).gtag?.('event', 'exam_interest', { exam });

export default function ExamStrip() {
  const [picked, setPicked] = useState<Exam | null>(null);
  return (
    <div className="mb-6">
      <ul className="-mx-[14px] flex list-none gap-2 overflow-x-auto px-[14px] pb-1 md:mx-0 md:flex-wrap md:px-0" aria-label="Exams">
        {EXAMS.map((e) => (
          <li key={e.name} className="shrink-0">
            <button
              type="button"
              aria-pressed={picked?.name === e.name}
              onClick={() => { setPicked(e); tell(e.name); }}
              className={`v2-focus inline-flex min-h-[44px] items-center gap-2 rounded-full border-2 px-4 text-ink ${e.status === 'Coming' ? 'border-dashed border-line' : 'border-line bg-surface-raised'} aria-pressed:border-accent`}
            >
              <span className="font-bold">{e.name}</span>
              <span className={`text-step--1 ${e.status === 'Ready' ? 'font-semibold text-positive' : 'text-ink-soft'}`}>{e.status}</span>
            </button>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-step--1 text-ink-soft" aria-live="polite">
        {picked ? (
          <>
            {picked.line}{' '}
            {picked.href && <Link href={picked.href} className="v2-focus font-semibold text-accent underline" data-inline-link>Open</Link>}
          </>
        ) : 'Past papers ready today: Cambridge and Edexcel maths.'}
      </p>
    </div>
  );
}
