"use client";

import React, { memo } from 'react';
import { AttemptAnswer } from '@/types';
import { ImageLightbox } from './ImageLightbox';
import { FormattedFeedback } from './FormattedFeedback';
import { API_URL } from '@/utils/apiUrl';
import { Card, Chip } from '@/ui/v2';
import MathText from '@/components/workspace/MathText';

interface QuestionReviewProps {
    answer: AttemptAnswer;
    questionNumber: number;
}

const getFullImageUrl = (path?: string) => {
    if (!path) return '';
    if (path.startsWith('http')) return path;
    return `${API_URL}${path.startsWith('/') ? '' : '/'}${path}`;
};

/**
 * One question of a finished attempt: the question, the student's answer, the marks and the written feedback.
 * Status is a word and a shape (tick, wave, cross), never colour alone.
 */
const QuestionReviewComponent: React.FC<QuestionReviewProps> = ({ answer, questionNumber }) => {
    const isCorrect = answer.marksAwarded === answer.marksAvailable;
    const isPartial = answer.marksAwarded !== null && answer.marksAwarded > 0 && answer.marksAwarded < answer.marksAvailable;
    const card = isCorrect ? 'border-positive' : isPartial ? 'border-caution' : 'border-pen';
    const tone = isCorrect ? 'positive' : isPartial ? 'caution' : 'pen';
    const word = isCorrect ? 'Correct' : isPartial ? 'Partially correct' : 'Incorrect';
    const markColour = isCorrect ? 'text-positive' : isPartial ? 'text-caution' : 'text-pen';

    return (
        <Card className={`flex flex-col gap-5 border-l-4 p-4 sm:p-6 ${card}`} data-testid="question-review">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-4">
                <div>
                    <h3 className="font-serif text-step-2 font-bold text-ink">Question {questionNumber}</h3>
                    <Chip tone={tone}>{word}</Chip>
                </div>
                <p className="rounded-t-md border border-line bg-surface-raised px-4 py-2">
                    <span className={`font-serif text-step-3 font-bold tabular-nums ${markColour}`}>{answer.marksAwarded ?? 0}</span>
                    <span className="mx-1 text-step-1 text-ink-soft">/</span>
                    <span className="font-serif text-step-2 font-semibold tabular-nums text-ink-soft">{answer.marksAvailable}</span>
                    <span className="ml-1 text-step--1 text-ink-soft">marks</span>
                </p>
            </div>

            <section aria-label="Question">
                <h4 className="mb-2 text-step--1 font-semibold uppercase tracking-wide text-ink-soft">Question reference</h4>
                <div className="rounded-t-md border border-line bg-surface-raised p-4">
                    {answer.questionImageUrl ? (
                        <div className="mb-4">
                            <p className="mb-2 text-step--1 font-semibold text-ink-soft">Question image</p>
                            <ImageLightbox
                                src={getFullImageUrl(answer.questionImageUrl)}
                                alt="Question reference"
                                className="h-auto max-w-full rounded-t-md border border-line"
                                style={{ maxHeight: '400px' }}
                                onError={(e) => {
                                    console.error('Failed to load question image:', answer.questionImageUrl);
                                    e.currentTarget.style.display = 'none';
                                }}
                            />
                        </div>
                    ) : null}
                    {!answer.hideQuestionText ? (
                        <p className="whitespace-pre-wrap font-serif text-step-1 leading-relaxed text-ink [overflow-wrap:anywhere]">
                            {answer.questionText ? <MathText text={answer.questionText} /> : <span className="text-step-0 italic text-ink-soft">No question text available</span>}
                        </p>
                    ) : null}
                    {!answer.questionImageUrl && answer.hideQuestionText ? (
                        <p className="mt-2 text-step-0 italic text-caution">(Question text is hidden and no reference image is available)</p>
                    ) : null}
                </div>
            </section>

            <section aria-label="Your answer">
                <h4 className="mb-2 text-step--1 font-semibold uppercase tracking-wide text-ink-soft">Your answer</h4>
                <div className="flex min-h-[100px] flex-col gap-4 rounded-t-md border-l-4 border-student bg-surface-sunken p-3 sm:p-4">
                    {answer.imageUrl ? (
                        <div>
                            <p className="mb-1 text-step--1 font-semibold text-ink-soft">Uploaded handwriting</p>
                            <ImageLightbox
                                src={getFullImageUrl(answer.imageUrl)}
                                alt="Handwritten answer"
                                className="h-auto max-w-full rounded-t-sm border border-line-strong"
                                style={{ maxHeight: '400px' }}
                                onError={(e) => {
                                    console.error('Failed to load student answer image:', answer.imageUrl);
                                    e.currentTarget.style.display = 'none';
                                }}
                            />
                        </div>
                    ) : null}

                    {answer.answerText || answer.extractedText ? (
                        <div className="flex flex-col gap-2">
                            {answer.answerText ? (
                                <div>
                                    {answer.imageUrl ? <p className="mb-1 text-step--1 font-semibold text-ink-soft">Typed answer</p> : null}
                                    <p className="whitespace-pre-wrap text-step-0 leading-relaxed text-student [overflow-wrap:anywhere]">{answer.answerText}</p>
                                </div>
                            ) : null}
                            {answer.extractedText && !answer.answerText ? (
                                <div>
                                    <p className="mb-1 text-step--1 font-semibold italic text-ink-soft">Extracted from handwriting</p>
                                    <div className="text-step-0 leading-relaxed text-ink"><FormattedFeedback content={answer.extractedText} /></div>
                                </div>
                            ) : null}
                        </div>
                    ) : null}

                    {!answer.answerText && !answer.imageUrl && !answer.extractedText && !answer.selectedOptionId ? (
                        <p className="py-2 text-step-0 italic text-ink-soft">No answer provided or detected.</p>
                    ) : null}

                    {answer.selectedOptionId ? (
                        <p className="rounded-t-sm border border-line bg-surface-raised p-2 text-step-0 text-ink">
                            Selected option: <span className="font-bold">{answer.selectedOptionText || `ID ${answer.selectedOptionId}`}</span>
                        </p>
                    ) : null}
                </div>
            </section>

            <section aria-label="Feedback" className="border-t border-line pt-5">
                <h4 className="mb-3 text-step--1 font-semibold uppercase tracking-wide text-ink-soft">Feedback and explanation</h4>
                <div className="rounded-t-lg border border-accent bg-accent-soft p-4">
                    {answer.aiFeedback ? (
                        <FormattedFeedback content={answer.aiFeedback} />
                    ) : (
                        <div className="flex flex-col gap-2 text-step-0 text-ink-soft">
                            <p>Feedback is being generated. Please refresh the page in a moment.</p>
                            <p className="text-step--1">If this persists, the analysis may have hit an error. Try refreshing or re-submitting.</p>
                        </div>
                    )}
                </div>
            </section>
        </Card>
    );
};

export const QuestionReview = memo(QuestionReviewComponent);
QuestionReview.displayName = 'QuestionReview';
