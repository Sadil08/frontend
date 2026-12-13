'use client';

import { PaperQuestion } from '@/types/marking';
import { ui } from '@/components/mypapers/ui';

interface Props {
  questions: PaperQuestion[];
  activeId: string;
  answered: Set<string>;
  onSelect: (id: string) => void;
}

export const questionLabel = (q: PaperQuestion) => q.label || `${q.number}${q.partLabel ? `(${q.partLabel})` : ''}`;

export default function QuestionList({ questions, activeId, answered, onSelect }: Props) {
  return (
    <nav aria-label="Questions" className={`${ui.card} min-w-0 max-w-full !p-t-xs md:row-span-2 lg:row-span-1`}>
      <ul className="m-0 flex min-w-0 list-none gap-t-2xs overflow-x-auto p-0 [contain:paint] md:flex-col md:overflow-visible md:[contain:none]">
        {questions.map((q) => {
          const active = q.id === activeId;
          const done = answered.has(q.id!);
          return (
            <li key={q.id} className="shrink-0">
              <button
                type="button"
                onClick={() => onSelect(q.id!)}
                aria-current={active ? 'true' : undefined}
                className={`flex min-h-[2.75rem] w-full items-center gap-t-xs rounded-t-md px-t-sm py-t-xs text-left text-step--1 text-ink hover:bg-surface-sunken focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus ${active ? 'bg-accent-soft font-semibold' : ''}`}
              >
                <strong>{questionLabel(q)}</strong>
                <span className="text-ink-soft">{q.maxMarks} {q.maxMarks === 1 ? 'mark' : 'marks'}</span>
                <span className="ml-auto text-positive" aria-hidden="true">{done ? '✓' : ''}</span>
                <span className="sr-only">{done ? 'answered' : 'not answered'}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className={`${ui.muted} p-t-xs`} aria-live="polite">{answered.size} of {questions.length} answered</p>
    </nav>
  );
}
