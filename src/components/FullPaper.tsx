"use client";

import React, { useState, useEffect } from 'react';
import { PaperAttemptDto, AnswerSubmissionDto } from '@/types';
import { MCQQuestion } from './MCQQuestion';
import EssayQuestion from './EssayQuestion';
import { Button, Callout, Card, Sheet } from '@/ui/v2';
import { useAuth } from '@/context/AuthContext';
import * as paperStorage from '@/utils/paperAttemptStorage';
import { useAutosave } from '@/hooks/useAutosave';
import { saveDraftAnswers, loadDraftAnswers } from '@/services/answerService';

/**
 * Props for FullPaper component
 */
interface FullPaperProps {
    /** Paper attempt data with all questions */
    paperData: PaperAttemptDto;
    /** Callback when paper is submitted */
    onSubmit: (answers: AnswerSubmissionDto[]) => void;
    /** Whether submission is in progress */
    isSubmitting?: boolean;
}

/**
 * FullPaper Component
 * Displays complete paper with all questions for student attempt
 * Features:
 * - Renders all questions (MCQ and Essay)
 * - Tracks answers in state
 * - Progress indicator
 * - Confirmation modal before submission
 * - Scroll-to-top button
 * - Submit button at bottom
 * - Database-backed autosave every 30 seconds
 */
export const FullPaper: React.FC<FullPaperProps> = ({
    paperData,
    onSubmit,
    isSubmitting = false
}) => {
    const { user } = useAuth();
    const [answers, setAnswers] = useState<Map<number, AnswerSubmissionDto>>(new Map());
    const [showSubmitModal, setShowSubmitModal] = useState(false);
    const [showScrollTop, setShowScrollTop] = useState(false);

    // Auto-save answers to database every 30 seconds
    useAutosave(
        async () => {
            if (!paperData?.attemptId || answers.size === 0) return;

            const answersArray = Array.from(answers.values());
            await saveDraftAnswers(paperData.attemptId, answersArray);
        },
        answers,
        { interval: 30000, enabled: !isSubmitting }
    );

    // Load saved answers from database (primary) or localStorage (fallback) on mount
    useEffect(() => {
        if (!paperData || !user || !paperData.attemptId) return;

        // Try loading from database first
        loadDraftAnswers(paperData.attemptId)
            .then(draftAnswers => {
                if (draftAnswers && draftAnswers.length > 0) {
                    const converted = new Map<number, AnswerSubmissionDto>();
                    draftAnswers.forEach(draft => {
                        converted.set(draft.questionId, {
                            questionId: draft.questionId,
                            answerText: draft.answerText,
                            imageUrl: draft.imageUrl,
                            extractedText: draft.extractedText,
                            selectedOptionId: draft.selectedOptionId
                        });
                    });
                    setAnswers(converted);
                    console.log(`✅ Restored ${converted.size} answers from database`);
                    return;
                }

                // Fallback to localStorage if no database drafts
                const savedAnswers = paperStorage.loadPaperAttempt(paperData.id, user.id);
                if (savedAnswers && savedAnswers.size > 0) {
                    const converted = new Map<number, AnswerSubmissionDto>();
                    savedAnswers.forEach((stored, questionId) => {
                        converted.set(questionId, {
                            questionId: stored.questionId,
                            answerText: stored.answerText,
                            imageUrl: stored.imageUrl,
                            extractedText: stored.extractedText,
                            selectedOptionId: stored.selectedOptionId
                        });
                    });
                    setAnswers(converted);
                    console.log(`✅ Restored ${converted.size} answers from localStorage`);
                }
            })
            .catch(error => {
                console.warn('Failed to load drafts from database, trying localStorage:', error);

                // Fallback to localStorage on error
                const savedAnswers = paperStorage.loadPaperAttempt(paperData.id, user.id);
                if (savedAnswers && savedAnswers.size > 0) {
                    const converted = new Map<number, AnswerSubmissionDto>();
                    savedAnswers.forEach((stored, questionId) => {
                        converted.set(questionId, {
                            questionId: stored.questionId,
                            answerText: stored.answerText,
                            imageUrl: stored.imageUrl,
                            extractedText: stored.extractedText,
                            selectedOptionId: stored.selectedOptionId
                        });
                    });
                    setAnswers(converted);
                    console.log(`✅ Restored ${converted.size} answers from localStorage (fallback)`);
                }
            });
    }, [paperData, user]);

    // Handle scroll to show/hide scroll-to-top button
    React.useEffect(() => {
        const handleScroll = () => {
            setShowScrollTop(window.scrollY > 300);
        };

        window.addEventListener('scroll', handleScroll);
        return () => window.removeEventListener('scroll', handleScroll);
    }, []);

    /**
     * Handle answer change for MCQ questions
     */
    const handleMCQAnswer = (questionId: number, selectedOptionId: number) => {
        const newAnswers = new Map(answers);
        newAnswers.set(questionId, {
            questionId,
            selectedOptionId,
            answerText: undefined
        });
        setAnswers(newAnswers);

        // Save to localStorage
        if (user && paperData) {
            paperStorage.updateAnswer(paperData.id, user.id, questionId, {
                questionId,
                selectedOptionId
            });
        }
    };

    /**
     * Handle answer change for Essay questions
     */
    const handleEssayAnswer = (questionId: number, answerText: string, imageUrl?: string, extractedText?: string) => {
        const newAnswers = new Map(answers);
        const existing = newAnswers.get(questionId);

        const updated = {
            questionId,
            selectedOptionId: undefined,
            answerText,
            // Preserve existing image/extracted text if not provided (e.g. typing update)
            imageUrl: imageUrl || existing?.imageUrl,
            extractedText: extractedText || existing?.extractedText
        };

        newAnswers.set(questionId, updated);
        setAnswers(newAnswers);

        // Save to localStorage
        if (user && paperData) {
            paperStorage.updateAnswer(paperData.id, user.id, questionId, {
                questionId,
                answerText: updated.answerText,
                imageUrl: updated.imageUrl,
                extractedText: updated.extractedText
            });

            // IMMEDIATE CLOUD SAVE for image uploads/extractions
            // This ensures "on the go" saving as requested by user
            if ((imageUrl || extractedText) && paperData.attemptId) {
                // We construct a specific DTO for this single answer to save immediately
                const answersToSave = [{
                    questionId,
                    answerText: updated.answerText,
                    imageUrl: updated.imageUrl,
                    extractedText: updated.extractedText,
                    selectedOptionId: undefined
                }];
                // Call the service directly (fire and forget, but log error)
                saveDraftAnswers(paperData.attemptId, answersToSave)
                    .then(() => console.log(`☁️ Immediately saved answer for Q${questionId}`))
                    .catch(err => console.error('Failed to auto-save answer:', err));
            }
        }
    };

    /**
     * Calculate progress
     */
    const totalQuestions = paperData.questions.length;
    const answeredQuestions = answers.size;
    const progressPercentage = totalQuestions > 0 ? (answeredQuestions / totalQuestions) * 100 : 0;

    /**
     * Handle submit button click: always asks first. The sheet warns when some questions are unanswered.
     */
    const handleSubmitClick = () => setShowSubmitModal(true);

    /**
     * Confirm submission
     */
    const handleConfirmSubmit = () => {
        const answerArray = Array.from(answers.values());
        onSubmit(answerArray);
        setShowSubmitModal(false);

        // Clear localStorage after successful submission
        if (user && paperData) {
            paperStorage.clearPaperAttempt(paperData.id, user.id);
            console.log('[FullPaper] Cleared localStorage after submission');
        }
    };

    /**
     * Scroll to top
     */
    const scrollToTop = () => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const incomplete = answeredQuestions < totalQuestions;
    return (
        <div className="mx-auto max-w-5xl">
            <Card className="mb-4 p-5">
                <h1 className="font-serif text-step-3 font-bold leading-tight text-ink [overflow-wrap:anywhere]">{paperData.name}</h1>
                {paperData.description ? <p className="mt-1 max-w-prose text-step-0 text-ink-soft">{paperData.description}</p> : null}
                <p className="mt-3 flex flex-wrap gap-2 text-step--1 text-ink-soft">
                    <span className="rounded-t-pill border border-line bg-surface-sunken px-3 py-1 font-semibold">{totalQuestions} questions</span>
                    <span className="rounded-t-pill border border-line bg-surface-sunken px-3 py-1 font-semibold">{paperData.type}</span>
                </p>
            </Card>

            {/* progress: sticky under the top bar, words and a bar */}
            <div className="sticky top-0 z-20 mb-6 rounded-t-lg border border-line bg-surface-raised px-4 py-2" data-testid="paper-progress">
                <div className="mb-1 flex items-center justify-between gap-2 text-step--1">
                    <span className="font-semibold text-ink-soft">
                        Progress: <span className="tabular-nums text-ink">{answeredQuestions}</span>/{totalQuestions} answered
                    </span>
                    <span className="font-semibold tabular-nums text-ink-soft">{progressPercentage.toFixed(0)}%</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-t-pill bg-line" role="progressbar" aria-label="Questions answered" aria-valuemin={0} aria-valuemax={totalQuestions} aria-valuenow={answeredQuestions}>
                    <div className="h-2 rounded-t-pill bg-accent" style={{ width: `${progressPercentage}%` }} />
                </div>
            </div>

            <ol className="flex list-none flex-col gap-6 p-0" aria-label="Questions">
                {paperData.questions.map((question, index) => (
                    <li key={question.id}>
                        <Card className="p-4 sm:p-6">
                            {question.type === 'MCQ' ? (
                                <MCQQuestion
                                    question={question}
                                    questionNumber={index + 1}
                                    selectedOptionId={answers.get(question.id)?.selectedOptionId}
                                    onAnswerChange={handleMCQAnswer}
                                />
                            ) : (
                                <EssayQuestion
                                    question={question}
                                    questionNumber={index + 1}
                                    answerText={answers.get(question.id)?.answerText || ''}
                                    imageUrl={answers.get(question.id)?.imageUrl || ''}
                                    extractedText={answers.get(question.id)?.extractedText || ''}
                                    paperId={paperData.id}
                                    attemptId={paperData.attemptId} // for extraction tracking
                                    onAnswerChange={handleEssayAnswer}
                                />
                            )}
                        </Card>
                    </li>
                ))}
            </ol>

            {/* submit bar: stays at the bottom, above the phone tab bar */}
            <div className="v2s-sticky-actions sticky z-20 mt-10 flex flex-wrap items-center justify-between gap-3 rounded-t-lg border border-line bg-surface-raised px-4 py-3">
                <p className={`text-step-0 font-semibold ${incomplete ? 'text-caution' : 'text-positive'}`}>
                    {incomplete ? `${totalQuestions - answeredQuestions} remaining` : 'All answered'}
                </p>
                <Button size="lg" onClick={handleSubmitClick} loading={isSubmitting} loadingLabel="Submitting">Submit paper</Button>
            </div>

            {showScrollTop ? (
                <button
                    type="button"
                    onClick={scrollToTop}
                    className="v2-focus v2-state fixed bottom-28 right-4 z-30 grid h-12 w-12 place-items-center rounded-t-pill border border-line-strong bg-surface-raised font-bold text-ink hover:bg-surface-sunken"
                    aria-label="Scroll to top"
                >
                    <span aria-hidden="true">&uarr;</span>
                </button>
            ) : null}

            <Sheet open={showSubmitModal} onClose={() => setShowSubmitModal(false)} title="Confirm submission">
                <div className="flex flex-col gap-4">
                    {incomplete ? (
                        <Callout tone="caution" title="Incomplete submission">
                            You have answered {answeredQuestions} out of {totalQuestions} questions.
                        </Callout>
                    ) : null}
                    <p className="text-step-0 text-ink-soft">Are you sure you want to submit your paper? You will not be able to change your answers after submission.</p>
                    <dl className="grid grid-cols-3 gap-3 text-center">
                        {[['Total', totalQuestions], ['Answered', answeredQuestions], ['Left', totalQuestions - answeredQuestions]].map(([k, v]) => (
                            <div key={k} className="rounded-t-md border border-line bg-surface-sunken p-2">
                                <dt className="text-step--1 font-semibold text-ink-soft">{k}</dt>
                                <dd className="font-serif text-step-2 font-bold tabular-nums text-ink">{v}</dd>
                            </div>
                        ))}
                    </dl>
                    <div className="flex flex-wrap gap-3">
                        <Button variant="secondary" onClick={() => setShowSubmitModal(false)}>{incomplete ? 'Continue answering' : 'Keep working'}</Button>
                        <Button onClick={handleConfirmSubmit}>{incomplete ? 'Yes, submit anyway' : 'Yes, submit paper'}</Button>
                    </div>
                </div>
            </Sheet>
        </div>
    );
};
