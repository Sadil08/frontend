"use client";

import React, { useEffect, useState, useCallback, Suspense } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';

import Link from 'next/link';
import { ResultsCard } from '@/components/ResultsCard';
import StudentPage from '@/components/v2student/legacy/StudentPage';
import { Busy } from '@/components/v2student/legacy/kit';
import { Button, Callout, Card, Sheet, useToast } from '@/ui/v2';
import { LinkButton as ButtonLink } from '@/components/v2student/legacy/LinkButton';
import { LeaderboardTable } from '@/components/LeaderboardTable';
import { paperService } from '@/services/paperService';
import { leaderboardService } from '@/services/leaderboardService';
import { AttemptDetails } from '@/types';
import { LeaderboardEntry } from '@/types/leaderboardTypes';

import { AttemptStatusBanner } from '@/components/AttemptStatusBanner';
import YouTubeEmbed from '@/components/YouTubeEmbed';

function ResultsContent() {
    const toast = useToast();
    const params = useParams();
    const router = useRouter();
    const searchParams = useSearchParams();
    const attemptId = searchParams.get('attemptId');
    const paperId = parseInt(params.id as string);

    const [attempt, setAttempt] = useState<AttemptDetails | null>(null);
    const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadingLeaderboard, setLoadingLeaderboard] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [optingIn, setOptingIn] = useState(false);
    const [confirmShare, setConfirmShare] = useState(false);

    const fetchResults = useCallback(async () => {
        try {
            setLoading(true);
            setError(null);
            const data = await paperService.getAttemptResults(parseInt(attemptId!));
            setAttempt(data);
        } catch (err: any) {
            console.error('Error fetching results:', err);
            setError(err.response?.data?.message || 'Failed to load results');
            toast.push({ tone: 'pen', title: 'Failed to load results' });
        } finally {
            setLoading(false);
        }
    }, [attemptId]);

    const fetchLeaderboard = useCallback(async () => {
        try {
            setLoadingLeaderboard(true);
            const data = await leaderboardService.getPaperLeaderboard(paperId, attempt?.studentId);
            setLeaderboard(data);
        } catch (err: any) {
            console.error('Error fetching leaderboard:', err);
            // Don't show error message for leaderboard - it's optional
        } finally {
            setLoadingLeaderboard(false);
        }
    }, [paperId, attempt?.studentId]);

    useEffect(() => {
        if (attemptId) {
            fetchResults();
            fetchLeaderboard();

            // Poll for AI feedback if not ready
            const pollInterval = setInterval(() => {
                setAttempt(currentAttempt => {
                    if (currentAttempt && (currentAttempt.totalMarks === null || currentAttempt.overallFeedback === null)) {
                        fetchResults();
                        return currentAttempt;
                    }
                    return currentAttempt;
                });
            }, 5000);

            return () => clearInterval(pollInterval);
        }
    }, [attemptId, fetchResults, fetchLeaderboard]);

    /** Opens the confirmation sheet; the share happens only after the student agrees. */
    const handleOptIn = () => {
        if (!attemptId) return;
        setConfirmShare(true);
    };

    const doOptIn = async () => {
        if (!attemptId) return;
        try {
            setOptingIn(true);
            await leaderboardService.optInToLeaderboard(parseInt(attemptId));
            toast.push({ tone: 'positive', title: 'You are on the leaderboard' });
            setConfirmShare(false);
            // Refresh leaderboard after opt-in
            fetchLeaderboard();
        } catch (err: any) {
            console.error('Error opting in:', err);
            toast.push({ tone: 'pen', title: 'Failed to opt in to the leaderboard' });
        } finally {
            setOptingIn(false);
        }
    };

    const getPerformancePercentage = () => {
        if (!attempt || !attempt.totalMarks) return 0;
        const totalPossible = attempt.paperTotalMarks || 100; // Use paper's total marks, fallback to 100
        return totalPossible > 0 ? (attempt.totalMarks / totalPossible) * 100 : 0;
    };

    const performancePercentage = getPerformancePercentage();

    const tone = performancePercentage >= 80 ? 'positive' : performancePercentage >= 60 ? 'accent' : performancePercentage >= 40 ? 'caution' : 'pen';
    const stroke = { positive: 'rgb(var(--c-positive))', accent: 'rgb(var(--c-accent))', caution: 'rgb(var(--c-caution))', pen: 'rgb(var(--c-pen))' }[tone];
    const retry = () => {
        if (!attempt) return;
        const urlParams = new URLSearchParams();
        if (attempt.originCustomBundleId) {
            urlParams.append('customBundleId', attempt.originCustomBundleId.toString());
        } else if (attempt.originBundleId) {
            urlParams.append('bundleId', attempt.originBundleId.toString());
        }
        router.push(`/papers/${params.id}/attempt?${urlParams.toString()}`);
    };

    return (
        <div className="mx-auto max-w-5xl">
            <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-1 text-step--1 text-ink-soft">
                <Link href={`/papers/${params.id}/past-attempts`} className="v2-focus inline-flex min-h-[44px] items-center rounded-t-sm px-1 text-accent underline" data-inline-link>Past attempts</Link>
                <span aria-hidden="true">/</span>
                <span aria-current="page" className="font-semibold text-ink">Results</span>
            </nav>

            {loading ? <Busy label="Loading your results" /> : null}

            {error && !loading ? (
                <Callout tone="pen" title="Failed to load results">
                    <p>{error}</p>
                    <ButtonLink href={`/papers/${params.id}/past-attempts`} variant="secondary" className="mt-3">Back to attempt history</ButtonLink>
                </Callout>
            ) : null}

            {!loading && !error && attempt ? (
                <>
                    <AttemptStatusBanner
                        attempt={{
                            id: attempt.id,
                            analysisCompleted: attempt.analysisCompleted,
                            analysisError: attempt.analysisError || undefined, // Convert null to undefined
                            submissionCount: attempt.submissionCount || 1, // Default to 1 if not present
                        }}
                        onRetrySuccess={fetchResults}
                    />

                    {attempt.videoUrl ? (
                        <Card className="mb-6">
                            <h2 className="mb-3 font-serif text-step-2 font-bold text-ink">Paper explanation</h2>
                            <YouTubeEmbed videoUrl={attempt.videoUrl} title="Paper solution walkthrough" />
                        </Card>
                    ) : null}

                    <Card className="mb-10 flex flex-col gap-6 p-6" data-testid="score-card">
                        <div className="text-center">
                            <h1 className="font-serif text-step-4 font-bold text-ink">Paper results</h1>
                            <p className="mt-1 text-step-0 text-ink-soft">Attempt #{attempt.attemptNumber}</p>
                        </div>

                        {attempt.totalMarks !== null ? (
                            <div className="flex flex-col items-center gap-2">
                                <div className="relative grid h-48 w-48 place-items-center">
                                    <svg className="absolute inset-0 h-full w-full -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
                                        <circle cx="50" cy="50" r="45" fill="none" stroke="rgb(var(--c-line))" strokeWidth="8" />
                                        <circle cx="50" cy="50" r="45" fill="none" stroke={stroke} strokeWidth="8" strokeDasharray={`${(performancePercentage / 100) * 283} 283`} strokeLinecap="round" />
                                    </svg>
                                    <p className="relative text-center">
                                        <span className="block font-serif text-step-4 font-bold tabular-nums text-ink">{attempt.totalMarks}</span>
                                        <span className="block text-step-0 text-ink-soft">/ {attempt.paperTotalMarks || 100}</span>
                                    </p>
                                </div>
                                <p className={`font-serif text-step-2 font-bold tabular-nums ${tone === 'accent' ? 'text-accent' : `text-${tone}`}`}>{performancePercentage.toFixed(1)}% score</p>
                            </div>
                        ) : (
                            <Callout tone="info" title="Analysing your results">
                                <p>AI is grading your answers and writing feedback. This usually takes 30 to 60 seconds. Your results are saved automatically, so you can come back later from Past attempts.</p>
                                <p className="mt-3 text-ink-soft">Taking longer than expected?</p>
                                <Button
                                    variant="secondary"
                                    className="mt-1"
                                    onClick={() => {
                                        // Force a retry call
                                        if (attempt?.id) {
                                            paperService.retryAnalysis(attempt.id)
                                                .then(() => {
                                                    toast.push({ tone: 'positive', title: 'Analysis retried' });
                                                    fetchResults();
                                                })
                                                .catch(() => toast.push({ tone: 'pen', title: 'Could not retry yet' }));
                                        }
                                    }}
                                >
                                    Retry manually
                                </Button>
                            </Callout>
                        )}

                        {attempt.overallFeedback ? (
                            <section aria-labelledby="overall-h" className="border-l-4 border-accent bg-surface-sunken p-4">
                                <h2 id="overall-h" className="mb-2 font-serif text-step-1 font-bold text-ink">Overall feedback</h2>
                                <p className="text-step-0 leading-relaxed text-ink-soft [overflow-wrap:anywhere]">{attempt.overallFeedback}</p>
                            </section>
                        ) : null}

                        {attempt.totalMarks !== null ? (
                            <div className="flex flex-wrap items-center justify-center gap-3">
                                <Button variant="secondary" loading={optingIn} loadingLabel="Sharing" onClick={handleOptIn}>Share on leaderboard</Button>
                                <Button onClick={retry}>Retry paper</Button>
                                <ButtonLink href={`/papers/${params.id}/past-attempts`} variant="secondary">Back to past attempts</ButtonLink>
                            </div>
                        ) : null}
                    </Card>

                    <section aria-labelledby="breakdown-h" className="mb-12">
                        <h2 id="breakdown-h" className="mb-4 font-serif text-step-3 font-bold text-ink">Question breakdown</h2>
                        <ul className="flex flex-col gap-6">
                            {attempt.answers.map((answer, index) => (
                                <li key={answer.id}><ResultsCard answer={answer} questionNumber={index + 1} /></li>
                            ))}
                        </ul>
                    </section>

                    <section aria-labelledby="lb-h" className="mb-12">
                        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                            <div>
                                <h2 id="lb-h" className="font-serif text-step-3 font-bold text-ink">Paper leaderboard</h2>
                                <p className="text-step-0 text-ink-soft">The best attempt from each student who opted in to share their results.</p>
                            </div>
                            <Button variant="secondary" onClick={fetchLeaderboard} loading={loadingLeaderboard} loadingLabel="Refreshing">Refresh board</Button>
                        </div>
                        <LeaderboardTable entries={leaderboard} currentUserId={attempt.studentId} loading={loadingLeaderboard} />
                    </section>

                    {attempt.timeTakenMinutes ? (
                        <Card className="mx-auto flex max-w-md items-center justify-between gap-4">
                            <span className="text-step-0 font-semibold text-ink-soft">Time taken</span>
                            <span className="font-serif text-step-2 font-bold tabular-nums text-ink">{attempt.timeTakenMinutes} minutes</span>
                        </Card>
                    ) : null}

                    <Sheet open={confirmShare} onClose={() => setConfirmShare(false)} title="Share your results?">
                        <div className="flex flex-col gap-4">
                            <p className="text-step-0 text-ink-soft">Your score will be visible on the leaderboard for this paper. Do you want to continue?</p>
                            <div className="flex flex-wrap gap-3">
                                <Button variant="secondary" onClick={() => setConfirmShare(false)}>No</Button>
                                <Button loading={optingIn} loadingLabel="Sharing" onClick={doOptIn}>Yes, share</Button>
                            </div>
                        </div>
                    </Sheet>
                </>
            ) : null}
        </div>
    );
}

export default function PaperResultsPage() {
    return (
        <StudentPage>
            <Suspense fallback={<Busy label="Loading your results" />}>
                <ResultsContent />
            </Suspense>
        </StudentPage>
    );
}
