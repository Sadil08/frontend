import React from 'react';
import { QuestionAttemptDto } from '@/types';
import { ImageLightbox } from './ImageLightbox';
import { API_URL } from '@/utils/apiUrl';
import MathText from '@/components/workspace/MathText';

/**
 * Props for MCQQuestion component
 */
interface MCQQuestionProps {
    /** Question data with options */
    question: QuestionAttemptDto;
    /** Question number for display */
    questionNumber: number;
    /** Currently selected option ID */
    selectedOptionId?: number;
    /** Callback when option is selected */
    onAnswerChange: (questionId: number, selectedOptionId: number) => void;
    /** Whether the question is disabled (e.g., after submission) */
    disabled?: boolean;
}

/**
 * MCQQuestion Component
 * Renders a multiple choice question with radio button options
 * Features:
 * - Visual feedback for selected option
 * - Accessible keyboard navigation
 * - Hover effects for better UX
 * - Disabled state support
 */
export const MCQQuestion: React.FC<MCQQuestionProps> = ({
    question,
    questionNumber,
    selectedOptionId,
    onAnswerChange,
    disabled = false
}) => {
    const getFullImageUrl = (url?: string) => {
        if (!url) return '';
        if (url.startsWith('http')) return url;
        const baseUrl = API_URL;
        return `${baseUrl}${url.startsWith('/') ? '' : '/'}${url}`;
    };

    return (
        <div className="space-y-6">
            {/* Question Header */}
            <div className="flex items-start justify-between gap-4">
                <div className="flex-1">
                    <div className="flex items-center gap-3 mb-3">
                        <span className="px-2.5 py-0.5 rounded-md bg-surface-raised border border-line text-step--1 font-semibold text-ink-soft uppercase tracking-wide">
                            Question {questionNumber}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full bg-surface-sunken text-ink-soft text-step--1 font-semibold">
                            {question.marks} {question.marks === 1 ? 'mark' : 'marks'}
                        </span>
                    </div>
                    {/* Question Text */}
                    {!question.hideQuestionText && (
                        <p className="font-serif text-step-1 text-ink leading-relaxed">
                            <MathText text={question.text} />
                        </p>
                    )}

                    {/* Display Question Image if required */}
                    {question.requiresImageDisplay && question.imageUrl && (
                        <div className="mt-4">
                            <ImageLightbox
                                src={getFullImageUrl(question.imageUrl)}
                                alt="Question Reference"
                                className="max-w-full h-auto rounded-lg border border-line"
                                style={{ maxHeight: '400px' }}
                            />
                        </div>
                    )}
                </div>
            </div>

            {/* Options */}
            {/* When a question image is shown, the options are already visible in the image.
                Use a compact grid of letter-only buttons. Otherwise show full text list. */}
            {question.requiresImageDisplay && question.imageUrl ? (
                <div className="mt-4">
                    <p className="text-step--1 font-semibold text-ink-soft uppercase tracking-wide mb-3">Select your answer:</p>
                    <div className="flex flex-wrap gap-3">
                        {question.options.map((option, index) => {
                            const isSelected = selectedOptionId === option.id;
                            const optionLetter = String.fromCharCode(65 + index);
                            return (
                                <label
                                    key={option.id}
                                    className={`
 flex items-center justify-center w-14 h-14 rounded-t-lg border-2 cursor-pointer focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-2 focus-within:outline-focus
 font-bold text-lg   select-none
 ${isSelected
 ? 'border-accent bg-accent-soft text-accent-strong '
 : 'border-line bg-surface-raised text-ink-soft hover:border-accent hover:bg-surface-sunken'
 }
 ${disabled ? 'opacity-60 cursor-not-allowed' : ''}
 `}
                                >
                                    <input
                                        type="radio"
                                        name={`question-${question.id}`}
                                        value={option.id}
                                        checked={isSelected}
                                        onChange={() => !disabled && onAnswerChange(question.id, option.id)}
                                        disabled={disabled}
                                        className="v2-sr-only"
                                    />
                                    {optionLetter}
                                </label>
                            );
                        })}
                    </div>
                </div>
            ) : (
                <div className="space-y-3 mt-4">
                    {question.options.map((option, index) => {
                        const isSelected = selectedOptionId === option.id;
                        const optionLetter = String.fromCharCode(65 + index);

                        return (
                            <label
                                key={option.id}
                                className={`
 relative flex min-h-[44px] items-center p-4 rounded-t-lg border-2 cursor-pointer focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-2 focus-within:outline-focus   group
 ${isSelected
 ? 'border-accent bg-accent-soft '
 : 'border-line bg-surface-raised hover:border-accent hover:bg-surface-sunken'
 }
 ${disabled ? 'opacity-60 cursor-not-allowed hover:border-line hover:bg-surface-raised' : ''}
 `}
                            >
                                <input
                                    type="radio"
                                    name={`question-${question.id}`}
                                    value={option.id}
                                    checked={isSelected}
                                    onChange={() => !disabled && onAnswerChange(question.id, option.id)}
                                    disabled={disabled}
                                    className="v2-sr-only"
                                />

                                {/* Custom Radio Button */}
                                <div className={`
 flex-shrink-0 w-6 h-6 rounded-full border-2 mr-4 flex items-center justify-center  
 ${isSelected
 ? 'border-accent bg-accent'
 : 'border-line-strong bg-surface-raised group-hover:border-accent'
 }
 `}>
                                    {isSelected && (
                                        <div className="w-2.5 h-2.5 rounded-full bg-surface-raised" />
                                    )}
                                </div>

                                {/* Option Content */}
                                <div className="flex-1">
                                    <div className="flex items-center gap-3">
                                        <span className={`
 font-bold text-sm w-6 h-6 flex items-center justify-center rounded-md flex-shrink-0
 ${isSelected ? 'bg-accent-soft text-accent-strong' : 'bg-surface-sunken text-ink-soft group-hover:bg-line'}
 `}>
                                            {optionLetter}
                                        </span>
                                        <span className={`
 text-base leading-snug
 ${isSelected ? 'text-accent-strong font-medium' : 'text-ink-soft'}
 `}>
                                            <MathText text={option.text} />
                                        </span>
                                    </div>
                                </div>

                                {/* Selected Indicator */}
                                {isSelected && (
                                    <div className="flex-shrink-0 ml-3">
                                        <svg className="w-6 h-6 text-accent" fill="currentColor" viewBox="0 0 20 20">
                                            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                                        </svg>
                                    </div>
                                )}
                            </label>
                        );
                    })}
                </div>
            )}
        </div>
    );
};
