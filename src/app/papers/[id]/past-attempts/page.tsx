"use client";

import React, { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import StudentPage from '@/components/v2student/legacy/StudentPage';
import { Busy, Empty, PageHead, Stat } from '@/components/v2student/legacy/kit';
import { Button, Callout, Card, Chip } from '@/ui/v2';
import { LinkButton as ButtonLink } from '@/components/v2student/legacy/LinkButton';
import type { ChipTone } from '@/ui/v2/Chip';
import { AttemptStatusBanner } from '@/components/AttemptStatusBanner';
import { paperService } from '@/services/paperService';
import { AttemptHistoryItem, PaperDto } from '@/types';
import YouTubeEmbed from '@/components/YouTubeEmbed';

/**
 * Past Attempts Page
 * Shows all previous attempts for a specific paper with navigation to detailed views
 */
function PastAttempts() {
    const params = useParams();
    const searchParams = useSearchParams();
    const paperId = parseInt(params.id as string);
    const bundleId = searchParams.get('bundleId');

    const getLink = (path: string) => {
        return bundleId ? `${path}?bundleId=${bundleId}` : path;
    };

    const [attempts, setAttempts] = useState<AttemptHistoryItem[]>([]);
    const [paper, setPaper] = useState<PaperDto | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [attemptInfo, setAttemptInfo] = useState<{ canAttempt: boolean, inProgressAttemptId?: number } | null>(null);

    useEffect(() => {
        if (paperId) {
            fetchPaper();
            fetchAttempts();
            fetchAttemptInfo();
        }
    }, [paperId]);

    const fetchPaper = async () => {
        try {
            const data = await paperService.getPaper(paperId);
            setPaper(data);
        } catch (err) {
            console.error('Error fetching paper details:', err);
        }
    };

    const fetchAttemptInfo = async () => {
        try {
            const infoMap = await paperService.getAttemptInfo([paperId], bundleId ? parseInt(bundleId) : undefined);
            const info = infoMap[paperId];
            if (info) {
                setAttemptInfo({
                    canAttempt: info.canAttempt ?? true,
                    inProgressAttemptId: info.inProgressAttemptId
                });
            }
        } catch (err) {
            console.error('Error fetching attempt info:', err);
        }
    };

    const fetchAttempts = async () => {
        try {
            setLoading(true);
            setError(null);

            const data = await paperService.getAttemptHistory(paperId);
            setAttempts(data);
        } catch (err: any) {
            console.error('Error fetching attempts:', err);
            setError('Failed to load past attempts. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    const getPerformanceColor = (percentage: number): string => {
        if (percentage >= 80) return 'text-positive';
        if (percentage >= 60) return 'text-accent';
        if (percentage >= 40) return 'text-caution';
        return 'text-pen';
    };

    const calculatePercentage = (attempt: AttemptHistoryItem): number => {
        const totalPossible = attempt.paperTotalMarks || 100; // Use paper's total marks, fallback to 100
        return totalPossible > 0 ? (attempt.totalMarks / totalPossible) * 100 : 0;
    };

    const formatDate = (dateString: string): string => {
        return new Date(dateString).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    };

    const STATUS: Record<string, { tone: ChipTone; word: string }> = {
        SUBMITTED: { tone: 'positive', word: 'Submitted' },
        IN_PROGRESS: { tone: 'caution', word: 'In progress' },
        ABANDONED: { tone: 'pen', word: 'Abandoned' },
    };
    const barTone = (p: number) => (p >= 80 ? 'bg-positive' : p >= 60 ? 'bg-accent' : p >= 40 ? 'bg-caution' : 'bg-pen');
    const backHref = getLink(`/papers/${paperId}`);
    const attemptHref = getLink(`/papers/${paperId}/attempt`);

    if (loading) return <Busy label="Loading your past attempts" />;

    if (error) {
        return (
            <Callout tone="pen" title="Unable to load attempts">
                <p>{error}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                    <Button onClick={fetchAttempts}>Try again</Button>
                    <ButtonLink href={backHref} variant="secondary">Back to paper</ButtonLink>
                </div>
            </Callout>
        );
    }

    return (
        <div className="mx-auto max-w-5xl">
            <ButtonLink href={backHref} variant="quiet" className="mb-2 -ml-4">Back to paper</ButtonLink>
            <PageHead title="Your past attempts" lead="Review your previous attempts and see how you have improved over time." />

            {paper?.videoUrl ? (
                <Card className="mb-8">
                    <h2 className="mb-3 font-serif text-step-2 font-bold text-ink">Paper explanation</h2>
                    <YouTubeEmbed videoUrl={paper.videoUrl} title="Paper explanation video" />
                </Card>
            ) : null}

            {attempts.length > 0 ? (
                <div role="group" aria-label="Summary" className="mb-8 grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <Stat label="Total attempts" value={attempts.length} />
                    <Stat
                        label="High scores (75%+)"
                        tone="positive"
                        value={attempts.filter((a) => ((a.totalMarks / (a.paperTotalMarks || 100)) * 100) >= 75).length}
                    />
                    <Stat label="Latest score" value={`${attempts[0] ? Math.round(calculatePercentage(attempts[0])) : 0}%`} />
                </div>
            ) : null}

            {attempts.length === 0 ? (
                <Empty title="No attempts yet" href={attemptHref} action="Start your first attempt">Start your first attempt to see your progress here.</Empty>
            ) : (
                <section aria-labelledby="hist-h" className="flex flex-col gap-4">
                    <div className="flex flex-wrap items-end justify-between gap-2">
                        <h2 id="hist-h" className="font-serif text-step-2 font-bold text-ink">Attempt history</h2>
                        <p className="text-step--1 text-ink-soft">Open an attempt to see detailed feedback.</p>
                    </div>
                    <ul className="flex flex-col gap-4" aria-label="Attempts">
                        {attempts.map((attempt, index) => {
                            const percentage = calculatePercentage(attempt);
                            const st = STATUS[attempt.status] ?? { tone: 'neutral' as ChipTone, word: attempt.status };
                            return (
                                <li key={attempt.id}>
                                    <Card className="flex flex-col gap-3 p-4" data-testid="attempt-card">
                                        <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
                                            <div className="min-w-0 flex-1 basis-64">
                                                <div className="mb-2 flex flex-wrap items-center gap-2">
                                                    <h3 className="font-serif text-step-1 font-bold text-ink">Attempt {attempt.attemptNumber}</h3>
                                                    <Chip tone={st.tone}>{st.word}</Chip>
                                                    {index === 0 ? <Chip tone="accent" icon={false}>Latest</Chip> : null}
                                                </div>
                                                <p className="flex flex-wrap gap-x-5 gap-y-1 text-step--1 text-ink-soft">
                                                    <span>{formatDate(attempt.completedAt || attempt.startedAt)}</span>
                                                    <span>{attempt.timeTakenMinutes} min</span>
                                                    <span>{attempt.totalMarks} marks</span>
                                                </p>
                                                {attempt.overallFeedbackSummary ? (
                                                    <p className="mt-3 line-clamp-2 border-l-4 border-accent bg-surface-sunken p-3 text-step-0 text-ink-soft [overflow-wrap:anywhere]">{attempt.overallFeedbackSummary}</p>
                                                ) : null}
                                            </div>
                                            <div className="text-right">
                                                <p className="font-serif text-step-4 font-bold tabular-nums text-ink">
                                                    {attempt.totalMarks}
                                                    <span className="text-step-1 text-ink-soft">/{attempt.paperTotalMarks || 100}</span>
                                                </p>
                                                <p className={`text-step-1 font-bold tabular-nums ${getPerformanceColor(percentage)}`}>{percentage.toFixed(0)}%</p>
                                                <div className="ml-auto mt-1 h-2 w-24 overflow-hidden rounded-t-pill bg-line" aria-hidden="true">
                                                    <div className={`h-full rounded-t-pill ${barTone(percentage)}`} style={{ width: `${Math.min(100, percentage)}%` }} />
                                                </div>
                                            </div>
                                        </div>

                                        {/* Retry analysis banner: only when the analysis failed or is incomplete */}
                                        {(!attempt.analysisCompleted || attempt.analysisError) && attempt.status === 'SUBMITTED' ? (
                                            <AttemptStatusBanner
                                                attempt={{
                                                    id: attempt.id,
                                                    analysisCompleted: attempt.analysisCompleted,
                                                    analysisError: attempt.analysisError || undefined,
                                                    submissionCount: attempt.submissionCount || 1,
                                                }}
                                                onRetrySuccess={fetchAttempts}
                                            />
                                        ) : null}

                                        <div className="border-t border-line pt-3">
                                            <ButtonLink href={`/papers/${paperId}/attempts/${attempt.id}`} variant="secondary">
                                                View full details<span className="v2-sr-only">: attempt {attempt.attemptNumber}</span>
                                            </ButtonLink>
                                        </div>
                                    </Card>
                                </li>
                            );
                        })}
                    </ul>
                </section>
            )}

            <Card className="mt-10 flex flex-col items-start gap-3 p-5">
                <h2 className="font-serif text-step-2 font-bold text-ink">
                    {attemptInfo?.inProgressAttemptId ? 'Continue your attempt' : attemptInfo?.canAttempt === false ? 'All attempts used' : 'Ready for another attempt?'}
                </h2>
                <div className="flex flex-wrap gap-3">
                    <ButtonLink
                        href={attemptHref}
                        aria-disabled={attemptInfo?.canAttempt === false && !attemptInfo?.inProgressAttemptId ? true : undefined}
                        onClick={(e) => {
                            if (attemptInfo?.canAttempt === false && !attemptInfo?.inProgressAttemptId) e.preventDefault();
                        }}
                    >
                        {attemptInfo?.inProgressAttemptId ? 'Resume attempt' : attemptInfo?.canAttempt === false ? 'No attempts left' : 'Start new attempt'}
                    </ButtonLink>
                    <ButtonLink href={backHref} variant="secondary">Back to paper details</ButtonLink>
                </div>
            </Card>
        </div>
    );
}

export default function PastAttemptsPage() {
    return (
        <StudentPage>
            <PastAttempts />
        </StudentPage>
    );
}
