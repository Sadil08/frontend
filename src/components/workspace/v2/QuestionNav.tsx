'use client';

import type { PaperQuestion } from '@/types/marking';
import { questionLabel } from '../QuestionList';
import { WsIcon } from './icons';

interface Props {
  questions: PaperQuestion[];
  activeId: string;
  answered: Set<string>;
  onSelect: (id: string) => void;
}

/**
 * One nav, two looks (CSS decides): a vertical list in the 3-pane layout, a horizontal strip of chips when stacked.
 * The strip is the labelled scroll strip (data-scroll-x) that the overflow gate allows.
 */
export default function QuestionNav({ questions, activeId, answered, onSelect }: Props) {
  return (
    <nav aria-label="Questions" className="ws2-nav">
      <p className="ws2-nav-title">Questions</p>
      <ul className="ws2-nav-list v2-scroll-x" data-scroll-x>
        {questions.map((q) => {
          const active = q.id === activeId;
          const done = answered.has(q.id!);
          return (
            <li key={q.id} className="shrink-0">
              <button
                type="button"
                onClick={() => onSelect(q.id!)}
                aria-current={active ? 'true' : undefined}
                className="ws2-qbtn v2-focus v2-state"
              >
                <strong>{questionLabel(q)}</strong>
                <span className="ws2-qmarks">
                  {q.maxMarks} {q.maxMarks === 1 ? 'mark' : 'marks'}
                </span>
                <span className="ws2-qdone" aria-hidden="true">{done ? <WsIcon name="tick" size={16} /> : null}</span>
                <span className="v2-sr-only">{done ? 'answered' : 'not answered'}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="ws2-nav-count" aria-live="polite">
        {answered.size} of {questions.length} answered. Unanswered questions are left out of your total.
      </p>
    </nav>
  );
}
