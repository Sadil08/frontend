import React from 'react';
import { ImageLightbox } from './ImageLightbox';
import { API_URL } from '@/utils/apiUrl';
import { Card } from '@/ui/v2';
import MathText from '@/components/workspace/MathText';

interface Option {
    id: number;
    text: string;
}

interface Question {
    id: number;
    text: string;
    type: 'MCQ' | 'ESSAY';
    options?: Option[];
    imageUrl?: string;
    requiresImageDisplay?: boolean;
    hideQuestionText?: boolean;
}

interface QuestionComponentProps {
    question: Question;
    value?: any;
    onChange: (value: any) => void;
    index: number;
}

const FOCUS = 'focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-2 focus-within:outline-focus';

/** One question for the school-paper attempt: numbered, optional image, radio options or a text box. */
export const QuestionComponent: React.FC<QuestionComponentProps> = ({ question, value, onChange, index }) => {
    const getFullImageUrl = (url?: string) => {
        if (!url) return '';
        if (url.startsWith('http')) return url;
        return `${API_URL}${url.startsWith('/') ? '' : '/'}${url}`;
    };

    return (
        <Card className="p-4 sm:p-6">
            <div className="mb-4 flex gap-4">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-t-pill border border-accent bg-accent-soft font-serif text-step-0 font-bold tabular-nums text-accent-strong">
                    {index + 1}
                    <span className="v2-sr-only"> question</span>
                </span>
                <div className="min-w-0 flex-1">
                    {!question.hideQuestionText ? <p className="font-serif text-step-1 leading-relaxed text-ink [overflow-wrap:anywhere]"><MathText text={question.text} /></p> : null}
                    {question.requiresImageDisplay && question.imageUrl ? (
                        <div className="mt-4">
                            <ImageLightbox src={getFullImageUrl(question.imageUrl)} alt="Question reference" className="h-auto max-w-full rounded-t-md border border-line" style={{ maxHeight: '300px' }} />
                        </div>
                    ) : null}
                </div>
            </div>

            {question.type === 'MCQ' ? (
                <fieldset className="flex flex-col gap-3">
                    <legend className="v2-sr-only">Answer options for question {index + 1}</legend>
                    {question.options?.map((option) => (
                        <label
                            key={option.id}
                            className={`flex min-h-[44px] cursor-pointer items-center gap-3 rounded-t-lg border-2 p-3 ${FOCUS} ${value === option.id ? 'border-accent bg-accent-soft text-accent-strong' : 'border-line bg-surface-raised text-ink hover:bg-surface-sunken'}`}
                        >
                            <input type="radio" name={`q-${question.id}`} value={option.id} checked={value === option.id} onChange={() => onChange(option.id)} className="v2-sr-only" />
                            <span aria-hidden="true" className={`grid h-6 w-6 shrink-0 place-items-center rounded-t-pill border-2 ${value === option.id ? 'border-accent bg-accent' : 'border-line-strong bg-surface-raised'}`}>
                                {value === option.id ? <span className="h-2.5 w-2.5 rounded-t-pill bg-accent-on" /> : null}
                            </span>
                            <span className="text-step-0 [overflow-wrap:anywhere]">{option.text}</span>
                        </label>
                    ))}
                </fieldset>
            ) : (
                <textarea
                    rows={8}
                    value={value ?? ''}
                    onChange={(e) => onChange(e.target.value)}
                    aria-label={`Your answer to question ${index + 1}`}
                    placeholder="Type your answer here..."
                    className="v2-focus min-h-[150px] w-full resize-y rounded-t-md border border-line-strong bg-surface-sunken p-3 text-[16px] text-ink placeholder:text-ink-faint"
                />
            )}
        </Card>
    );
};
