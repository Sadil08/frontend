'use client';

import { Chip, Icon } from '@/ui/v2';
import type { QuestionResult } from '@/types/marking';
import { formatMarks } from '../helpers';
import { needsReview, questionAriaLabel, questionStatus, STATUS_WORD } from './resultModel';

const TONE = { 'not-submitted': 'neutral', full: 'positive', partial: 'pen', none: 'pen' } as const;
const ICON = { 'not-submitted': 'info', full: 'tick', partial: 'cross', none: 'cross' } as const;

/**
 * One tile per question: label, marks and a status chip (shape + word + colour). Pressing a tile selects the question,
 * which opens its explanation (side panel, below the script, or bottom sheet).
 */
export default function QuestionGrid({ questions, selected, onSelect }: { questions: QuestionResult[]; selected: string | null; onSelect: (id: string) => void }) {
  return (
    <section aria-labelledby="v2-grid-h" data-testid="question-grid">
      <h2 id="v2-grid-h" className="mb-2 font-serif text-step-2 font-semibold">
        Question by question
      </h2>
      <ul className="v2s-qgrid">
        {questions.map((q) => {
          const st = questionStatus(q);
          const on = selected === q.questionId;
          return (
            <li key={q.questionId}>
              <button
                type="button"
                aria-pressed={on}
                aria-label={questionAriaLabel(q)}
                data-testid="question-tile"
                data-status={st}
                onClick={() => onSelect(q.questionId)}
                className={`v2-focus v2-state flex min-h-[64px] w-full flex-col items-start gap-1 rounded-t-md border p-2 text-left ${on ? 'border-accent bg-accent-soft' : 'border-line-strong bg-surface-raised hover:bg-surface-sunken'}`}
              >
                <span className="flex w-full items-baseline justify-between gap-2" aria-hidden="true">
                  <span className="font-serif text-step-1 font-bold">{q.label}</span>
                  <span className="text-step-0 font-semibold tabular-nums">{st === 'not-submitted' ? 'Skipped' : formatMarks(q.awarded, q.max)}</span>
                </span>
                <span className="flex flex-wrap gap-1" aria-hidden="true">
                  <Chip tone={TONE[st]} icon={ICON[st]}>
                    {STATUS_WORD[st]}
                  </Chip>
                  {st !== 'not-submitted' && needsReview(q) ? (
                    <Chip tone="review" icon="wave">
                      Second look
                    </Chip>
                  ) : null}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 flex items-center gap-1 text-step--1 text-ink-soft">
        <Icon name="info" size={14} /> Select a question to see why it got those marks.
      </p>
    </section>
  );
}
