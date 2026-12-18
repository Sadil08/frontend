"use client";

import React, { useEffect, useState } from 'react';
import { Busy } from '@/components/v2student/legacy/kit';
import { Callout, Card, Chip } from '@/ui/v2';
import type { ChipTone } from '@/ui/v2/Chip';
import { AttemptDetails } from '@/types';
import { paperService } from '@/services/paperService';
import { QuestionReview } from './QuestionReview';

interface AttemptResultsProps {
    attemptId: number;
}

/**
 * Comprehensive Attempt Results Component
 * Displays final weighted score, score breakdown, overall feedback, and question-by-question review
 */
export const AttemptResults: React.FC<AttemptResultsProps> = ({ attemptId }) => {
    const [attempt, setAttempt] = useState<AttemptDetails | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const fetchAttempt = async () => {
            try {
                setLoading(true);
                const data = await paperService.getAttemptDetails(attemptId);
                setAttempt(data);
            } catch (err: any) {
                setError(err.message || 'Failed to load attempt details');
            } finally {
                setLoading(false);
            }
        };

        fetchAttempt();
    }, [attemptId]);

    if (loading) return <Busy label="Loading your results" />;

    if (error || !attempt) {
        return (
            <div className="mx-auto max-w-4xl">
                <Callout tone="pen" title="Error loading results">{error || 'Could not load attempt details'}</Callout>
            </div>
        );
    }

    // Calculate metrics
    const totalObtained = attempt.answers.reduce((sum, a) => sum + (a.marksAwarded || 0), 0);
    const totalAllocated = attempt.answers.reduce((sum, a) => sum + a.marksAvailable, 0);
    const finalScore = attempt.totalMarks;
    const paperTotal = attempt.paperTotalMarks || 100;
    const percentage = paperTotal > 0 ? (finalScore / paperTotal) * 100 : 0;
    const isScaled = totalAllocated !== paperTotal;

    // Performance level (a word and a tone, never colour alone)
    const performance: { label: string; tone: ChipTone; text: string } =
        percentage >= 90 ? { label: 'Excellent', tone: 'positive', text: 'text-positive' }
        : percentage >= 75 ? { label: 'Very good', tone: 'positive', text: 'text-positive' }
        : percentage >= 60 ? { label: 'Good', tone: 'accent', text: 'text-accent' }
        : percentage >= 50 ? { label: 'Fair', tone: 'caution', text: 'text-caution' }
        : { label: 'Needs improvement', tone: 'pen', text: 'text-pen' };

    return (
        <div className="mx-auto flex max-w-6xl flex-col gap-6">
            <Card className="flex flex-col items-center gap-4 p-6 text-center" data-testid="score-summary">
                <h1 className="font-serif text-step-3 font-bold text-ink">Your score</h1>
                <p className="flex items-baseline justify-center gap-2 font-serif font-bold tabular-nums">
                    <span className="text-[clamp(3rem,14cqw,4.5rem)] leading-none text-ink">{finalScore}</span>
                    <span className="text-step-3 text-ink-soft">/</span>
                    <span className="text-step-4 text-ink-soft">{paperTotal}</span>
                </p>
                <p className={`font-serif text-step-3 font-bold tabular-nums ${performance.text}`}>{percentage.toFixed(1)}%</p>
                <Chip tone={performance.tone}>{performance.label}</Chip>
                <div className="h-3 w-full max-w-md overflow-hidden rounded-t-pill bg-line" role="progressbar" aria-label="Score" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(percentage)}>
                    <div className="h-full rounded-t-pill bg-accent" style={{ width: `${Math.min(100, Math.round(percentage))}%` }} />
                </div>
            </Card>

            {isScaled ? (
                <Card className="flex flex-col gap-4 p-5">
                    <h2 className="font-serif text-step-2 font-bold text-ink">Score breakdown</h2>
                    <Callout tone="info" title="Your score has been scaled">
                        The questions totalled {totalAllocated} marks, but this paper is set to {paperTotal} marks. Your final score was adjusted to match.
                    </Callout>
                    <dl className="grid grid-cols-1 gap-3 md:grid-cols-3">
                        <div className="rounded-t-md border border-line bg-surface-sunken p-4">
                            <dt className="text-step--1 font-semibold text-ink-soft">Raw score</dt>
                            <dd className="font-serif text-step-3 font-bold tabular-nums text-ink">{totalObtained}/{totalAllocated}</dd>
                            <dd className="text-step--1 text-ink-soft">Marks from questions</dd>
                        </div>
                        <div className="rounded-t-md border border-line bg-surface-sunken p-4">
                            <dt className="text-step--1 font-semibold text-ink-soft">Scaling factor</dt>
                            <dd className="font-serif text-step-3 font-bold tabular-nums text-ink">×{(paperTotal / totalAllocated).toFixed(2)}</dd>
                            <dd className="text-step--1 text-ink-soft">{totalAllocated > paperTotal ? 'Scaled down' : 'Scaled up'}</dd>
                        </div>
                        <div className="rounded-t-md border border-line bg-surface-sunken p-4">
                            <dt className="text-step--1 font-semibold text-ink-soft">Final score</dt>
                            <dd className="font-serif text-step-3 font-bold tabular-nums text-ink">{finalScore}/{paperTotal}</dd>
                            <dd className="text-step--1 text-ink-soft">Weighted result</dd>
                        </div>
                    </dl>
                    <p className="font-mono text-step-0 text-ink-soft">({totalObtained} ÷ {totalAllocated}) × {paperTotal} = {finalScore}</p>
                </Card>
            ) : null}

            {attempt.overallFeedback ? (
                <Card className="p-5">
                    <h2 className="mb-3 font-serif text-step-2 font-bold text-ink">Overall feedback</h2>
                    <p className="whitespace-pre-wrap text-step-0 leading-relaxed text-ink-soft [overflow-wrap:anywhere]">{attempt.overallFeedback}</p>
                </Card>
            ) : null}

            <h2 className="border-t border-line pt-6 font-serif text-step-3 font-bold text-ink">Question-by-question review</h2>
            <ul className="flex flex-col gap-6">
                {attempt.answers.map((answer, index) => (
                    <li key={answer.id}><QuestionReview answer={answer} questionNumber={index + 1} /></li>
                ))}
            </ul>

            <Card className="text-center">
                <p className="text-step-0 text-ink-soft">
                    Attempt completed on {new Date(attempt.completedAt).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                </p>
                <p className="text-step-0 text-ink-soft">Time taken: <span className="font-semibold text-ink">{attempt.timeTakenMinutes} minutes</span></p>
                <p className="text-step-0 text-ink-soft">Attempt #{attempt.attemptNumber}</p>
            </Card>
            <p className="text-step--1 text-ink-soft">AI marking can be wrong. If a mark looks off, compare it with the reasons under the question and ask your teacher.</p>
        </div>
    );
};
