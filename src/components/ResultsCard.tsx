"use client";

import React from 'react';
import { AttemptAnswer } from '@/types';
import { ImageLightbox } from './ImageLightbox';
import { FormattedFeedback } from './FormattedFeedback';
import { API_URL } from '@/utils/apiUrl';
import { Card } from '@/ui/v2';
import MathText from '@/components/workspace/MathText';

/**
 * Props for ResultsCard component
 */
interface ResultsCardProps {
    /** Answer data with AI feedback */
    answer: AttemptAnswer;
    /** Question number for display */
    questionNumber: number;
}

/**
 * ResultsCard Component
 * Displays individual question results with AI feedback
 * Features:
 * - Color-coded performance indicators
 * - Marks awarded vs available
 * - AI feedback display
 * - Image support for question and student answer
 */
export const ResultsCard: React.FC<ResultsCardProps> = ({
    answer,
    questionNumber
}) => {
    const marksAwarded = answer.marksAwarded ?? 0;
    const marksAvailable = answer.marksAvailable;
    const percentage = marksAvailable > 0 ? (marksAwarded / marksAvailable) * 100 : 0;

    // Determine performance level and colors
    const getPerformanceStyle = () => {
        if (percentage >= 80) {
            return {
                bgColor: 'bg-positive-soft',
                borderColor: 'border-positive',
                textColor: 'text-positive',
                badgeColor: 'bg-positive-soft text-positive',
                label: 'Excellent',
                progressColor: 'bg-positive'
            };
        } else if (percentage >= 60) {
            return {
                bgColor: 'bg-accent-soft',
                borderColor: 'border-accent',
                textColor: 'text-accent-strong',
                badgeColor: 'bg-accent-soft text-accent-strong',
                label: 'Good',
                progressColor: 'bg-accent'
            };
        } else if (percentage >= 40) {
            return {
                bgColor: 'bg-caution-soft',
                borderColor: 'border-caution',
                textColor: 'text-caution',
                badgeColor: 'bg-caution-soft text-caution',
                label: 'Fair',
                progressColor: 'bg-caution'
            };
        } else {
            return {
                bgColor: 'bg-pen-soft',
                borderColor: 'border-pen',
                textColor: 'text-pen',
                badgeColor: 'bg-pen-soft text-pen',
                label: 'Needs Improvement',
                progressColor: 'bg-pen'
            };
        }
    };

    const style = getPerformanceStyle();

    const getFullImageUrl = (path?: string) => {
        if (!path) return '';
        if (path.startsWith('http')) return path;
        const baseUrl = API_URL;
        const separator = path.startsWith('/') ? '' : '/';
        return `${baseUrl}${separator}${path}`;
    };

    return (
        <Card className={`flex flex-col gap-5 border ${style.borderColor} ${style.bgColor} p-4 sm:p-6`} data-testid="result-card">
            <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0 flex-1 basis-64">
                    <div className="mb-3 flex flex-wrap items-center gap-2">
                        <span className="rounded-t-md border border-line bg-surface-raised px-2.5 py-0.5 text-step--1 font-semibold text-ink-soft">Question {questionNumber}</span>
                        <span className={`rounded-t-pill px-2.5 py-0.5 text-step--1 font-semibold ${style.badgeColor}`}>{style.label}</span>
                    </div>

                    {answer.questionImageUrl ? (
                        <div className="mb-4">
                            <p className="mb-2 text-step--1 font-semibold text-ink-soft">Original question image</p>
                            <ImageLightbox
                                src={getFullImageUrl(answer.questionImageUrl)}
                                alt="Question reference"
                                className="h-auto max-w-full rounded-t-md border border-line"
                                style={{ maxHeight: '300px' }}
                                onError={(e) => { e.currentTarget.style.display = 'none'; }}
                            />
                        </div>
                    ) : null}

                    {!answer.hideQuestionText ? <p className="whitespace-pre-wrap font-serif text-step-1 leading-relaxed text-ink [overflow-wrap:anywhere]"><MathText text={answer.questionText} /></p> : null}
                </div>

                <div className="rounded-t-md border border-line bg-surface-raised px-4 py-2 text-right">
                    <p className={`font-serif text-step-3 font-bold tabular-nums ${style.textColor}`}>
                        {marksAwarded}
                        <span className="ml-1 text-step-0 font-normal text-ink-soft">/ {marksAvailable}</span>
                        <span className="v2-sr-only"> marks</span>
                    </p>
                    <p className="text-step--1 font-semibold text-ink-soft">{percentage.toFixed(0)}% score</p>
                </div>
            </div>

            <div className="h-2 w-full overflow-hidden rounded-t-pill bg-line" role="progressbar" aria-label={`Question ${questionNumber} score`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(percentage)}>
                <div className={`h-full rounded-t-pill ${style.progressColor}`} style={{ width: `${percentage}%` }} />
            </div>

            <section aria-label="Your answer">
                <h4 className="mb-2 text-step--1 font-semibold uppercase tracking-wide text-ink-soft">Your answer</h4>
                <div className="flex flex-col gap-4 rounded-t-lg border border-line bg-surface-raised p-4">
                    {answer.imageUrl ? (
                        <div>
                            <p className="mb-2 text-step--1 font-semibold text-ink-soft">Uploaded handwriting</p>
                            <ImageLightbox
                                src={getFullImageUrl(answer.imageUrl)}
                                alt="Handwritten answer"
                                className="h-auto max-w-full rounded-t-sm border border-line-strong"
                                style={{ maxHeight: '400px' }}
                                onError={(e) => { e.currentTarget.style.display = 'none'; }}
                            />
                        </div>
                    ) : null}

                    {answer.answerText || answer.extractedText ? (
                        <div className="flex flex-col gap-2">
                            {answer.answerText ? <p className="whitespace-pre-wrap text-step-0 leading-relaxed text-ink [overflow-wrap:anywhere]">{answer.answerText}</p> : null}
                            {answer.extractedText && !answer.answerText ? (
                                <div>
                                    <p className="mb-1 text-step--1 font-semibold italic text-ink-soft">Extracted content</p>
                                    <div className="leading-relaxed text-ink"><FormattedFeedback content={answer.extractedText} /></div>
                                </div>
                            ) : null}
                        </div>
                    ) : !answer.imageUrl ? (
                        <p className="italic text-ink-soft">No answer provided</p>
                    ) : null}
                </div>
            </section>

            {answer.aiFeedback ? (
                <section aria-label="Feedback">
                    <h4 className="mb-2 text-step--1 font-semibold uppercase tracking-wide text-accent-strong">Analysis and feedback</h4>
                    <div className="rounded-t-lg border border-accent border-l-4 bg-surface-raised p-4">
                        <FormattedFeedback content={answer.aiFeedback} />
                    </div>
                </section>
            ) : null}

            {!answer.aiFeedback && answer.marksAwarded === null ? (
                <p role="status" className="rounded-t-lg border border-caution bg-caution-soft p-4 text-step-0 font-semibold text-caution">
                    The answer is being analysed. Please check back in a few moments.
                </p>
            ) : null}
        </Card>
    );
};
