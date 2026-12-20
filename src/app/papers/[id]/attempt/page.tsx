"use client";

import React, { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';

import Link from 'next/link';
import { FullPaper } from '@/components/FullPaper';
import StudentPage from '@/components/v2student/legacy/StudentPage';
import { Busy } from '@/components/v2student/legacy/kit';
import { Button, Callout, Card, useToast } from '@/ui/v2';
import { LinkButton as ButtonLink } from '@/components/v2student/legacy/LinkButton';
import { ExtraAttemptsModal } from '@/components/ExtraAttemptsModal';
import { paperService } from '@/services/paperService';
import { bundleWorkService } from '@/services/bundleWorkService';
import { PaperAttemptDto, PaperSubmissionDto, AnswerSubmissionDto } from '@/types';

/**
 * Paper Attempt Page
 * Full paper attempt with all questions
 * Features:
 * - Fetches paper attempt data from new endpoint
 * - Displays full paper using FullPaper component
 * - Tracks time taken
 * - Submits all answers together
 * - Redirects to results page
 */
function PaperAttempt() {
    const toast = useToast();
    const params = useParams();
    const router = useRouter();
    const searchParams = useSearchParams();
    const paperId = parseInt(params.id as string);
    const bundleId = searchParams.get('bundleId') ? parseInt(searchParams.get('bundleId') as string) : null;
    const customBundleId = searchParams.get('customBundleId') ? parseInt(searchParams.get('customBundleId') as string) : null;
    const forceNew = searchParams.get('forceNew') === 'true';

    const [paperData, setPaperData] = useState<PaperAttemptDto | null>(null);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [startTime, setStartTime] = useState<number>(Date.now());
    const [error, setError] = useState<string | null>(null);
    const [showPurchaseModal, setShowPurchaseModal] = useState(false);

    // Prevent duplicate API calls - track the request key we've fetched
    const lastFetchKeyRef = React.useRef<string | null>(null);

    /**
     * Fetch paper attempt data
     */
    const fetchPaperAttempt = useCallback(async () => {
        // Create a unique key for this request to prevent duplicates
        const fetchKey = `${paperId}-${bundleId}-${customBundleId}-${forceNew}`;

        // Prevent duplicate calls for the same parameters
        if (lastFetchKeyRef.current === fetchKey) {
            console.log('[PaperAttempt] Skipping duplicate fetch for:', fetchKey);
            return;
        }

        if (!bundleId && !customBundleId) {
            setError('Missing Bundle context');
            toast.push({ tone: 'pen', title: 'Invalid access: bundle ID missing' });
            return;
        }

        // Mark this request as in-progress
        lastFetchKeyRef.current = fetchKey;

        try {
            setLoading(true);
            setError(null);
            setStartTime(Date.now());

            // Pass forceNew to API - creates fresh attempt when retrying
            // Pass bundleId OR customBundleId
            const data = await paperService.attemptPaper(paperId, bundleId || undefined, customBundleId || undefined, forceNew);
            setPaperData(data);

            // IMPORTANT: If this is a fresh retry (forceNew=true), clear localStorage
            // to prevent loading stale draft data from previous attempts
            if (forceNew) {
                const userId = localStorage.getItem('userId');
                if (userId) {
                    const storageKey = `paper_${paperId}_user_${userId}`;
                    localStorage.removeItem(storageKey);
                    console.log('[PaperAttempt] Cleared localStorage for fresh retry');
                }

                // Remove forceNew from URL to prevent accidentally creating another attempt on reload
                const newParams = new URLSearchParams(searchParams.toString());
                newParams.delete('forceNew');
                // Keep bundleId in the URL
                const newPath = newParams.toString()
                    ? `/papers/${paperId}/attempt?${newParams.toString()}`
                    : `/papers/${paperId}/attempt?bundleId=${bundleId}`;

                router.replace(newPath, { scroll: false });
            }
        } catch (err: any) {
            console.error('Error fetching paper attempt:', err);
            setError(err.response?.data?.message || 'Failed to load paper');
            toast.push({ tone: 'pen', title: 'Failed to load paper for attempt' });
            // Reset the fetch key on error to allow retry
            lastFetchKeyRef.current = null;

            // Redirect to dashboard after error
            setTimeout(() => {
                router.push('/dashboard');
            }, 3000);
        } finally {
            setLoading(false);
        }
    }, [paperId, bundleId, customBundleId, forceNew, router, searchParams]);

    // Papers from any bundle are answered in the workspace (pen, photo, typing).
    useEffect(() => {
        const owner = customBundleId ?? bundleId;
        if (!paperId || !owner) return;
        let cancelled = false;
        bundleWorkService
            .start(owner, paperId, customBundleId ? 'custom' : 'bundle')
            .then((made) => {
                if (!cancelled) router.replace(`/my-papers/${made.id}/workspace`);
            })
            .catch((e) => {
                if (cancelled) return;
                toast.push({ tone: 'pen', title: e instanceof Error ? e.message : 'Could not open the paper' });
                router.replace(customBundleId ? `/custom-bundles/${customBundleId}` : `/bundles/${bundleId}/papers`);
            });
        return () => {
            cancelled = true;
        };
    }, [paperId, bundleId, customBundleId]); // eslint-disable-line react-hooks/exhaustive-deps

    // Single useEffect to trigger fetch when we have valid parameters
    useEffect(() => {
        if (bundleId || customBundleId) return; // the redirect above handles it
        if (paperId && (bundleId || customBundleId)) {
            fetchPaperAttempt();
        } else if (!bundleId && !customBundleId) {
            setError('This paper must be accessed through a bundle.');
            setLoading(false);
        }
    }, [paperId, bundleId, customBundleId, fetchPaperAttempt]);

    /**
     * Handle paper submission
     */
    const handleSubmit = async (answers: AnswerSubmissionDto[]) => {
        try {
            if (!bundleId && !customBundleId) {
                toast.push({ tone: 'pen', title: 'Missing bundle context' });
                return;
            }
            setSubmitting(true);

            // Calculate time taken in minutes
            const timeTakenMinutes = Math.round((Date.now() - startTime) / 60000);

            // Create submission payload
            const submission: PaperSubmissionDto = {
                timeTakenMinutes,
                answers
            };

            // Submit paper
            const result = await paperService.submitPaper(paperId, submission, bundleId || undefined, customBundleId || undefined);

            toast.push({ tone: 'positive', title: 'Paper submitted', body: 'Taking you to your results.' });

            // Redirect to results page
            setTimeout(() => {
                router.push(`/papers/${paperId}/results?attemptId=${result.id}`);
            }, 1500);
        } catch (err: any) {
            console.error('Error submitting paper:', err);
            toast.push({ tone: 'pen', title: err.response?.data?.message || 'Failed to submit paper' });
            setSubmitting(false);
        }
    };

    /**
     * Handle successful purchase of extra attempts
     */
    const handlePurchaseSuccess = () => {
        // Refetch paper data to get updated attempt limits
        fetchPaperAttempt();
    };

    return (
        <>
            <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-1 text-step--1 text-ink-soft">
                <Link href="/dashboard" className="v2-focus inline-flex min-h-[44px] items-center rounded-t-sm px-1 text-accent underline" data-inline-link>My bundles</Link>
                <span aria-hidden="true">/</span>
                <span aria-current="page" className="max-w-[16rem] truncate font-semibold text-ink sm:max-w-md">{paperData?.name || 'Paper attempt'}</span>
            </nav>

            {paperData ? (
                <Card className="mb-6 flex flex-col gap-4 p-5" data-testid="attempt-status">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                        <div>
                            <h2 className="font-serif text-step-2 font-bold text-ink">Attempt status</h2>
                            <p className="text-step-0 text-ink-soft">
                                You have used <span className="font-semibold tabular-nums text-ink">{paperData.attemptsMade || 0}</span> of <span className="font-semibold tabular-nums text-ink">{paperData.maxAttempts || 0}</span> attempts.
                            </p>
                        </div>
                        <div className="sm:text-right">
                            <p className="font-serif text-step-4 font-bold tabular-nums text-ink">{paperData.remainingAttempts || 0}</p>
                            <p className="text-step--1 text-ink-soft">remaining</p>
                            {paperData.canAttempt !== false && !customBundleId ? (
                                <Button variant="quiet" onClick={() => setShowPurchaseModal(true)}>Buy more attempts</Button>
                            ) : null}
                        </div>
                    </div>
                    {paperData.canAttempt === false && !paperData.attemptId ? (
                        <Callout tone="pen" title="Attempt limit reached">
                            <p>You have used all {paperData.maxAttempts} attempts for this paper.</p>
                            <div className="mt-3 flex flex-wrap gap-2">
                                {!customBundleId ? <Button onClick={() => setShowPurchaseModal(true)}>Purchase extra attempts</Button> : null}
                                <ButtonLink href="/dashboard" variant="secondary">Return to my bundles</ButtonLink>
                            </div>
                        </Callout>
                    ) : null}
                </Card>
            ) : null}

            {loading ? <Busy label="Loading the paper" /> : null}

            {error && !loading ? (
                <Callout tone="pen" title="Failed to load the paper">
                    <p>{error}</p>
                    <p className="mt-2 text-ink-soft">Taking you back to your bundles in a moment.</p>
                    <ButtonLink href="/dashboard" variant="secondary" className="mt-3">Go now</ButtonLink>
                </Callout>
            ) : null}

            {/* Paper content: only when an attempt can be made */}
            {!loading && !error && paperData && paperData.canAttempt !== false ? (
                <FullPaper paperData={paperData} onSubmit={handleSubmit} isSubmitting={submitting} />
            ) : null}

            <ExtraAttemptsModal
                visible={showPurchaseModal}
                onClose={() => setShowPurchaseModal(false)}
                paperId={paperId}
                bundleId={bundleId || 0}
                onPurchaseSuccess={handlePurchaseSuccess}
            />
        </>
    );
}

export default function PaperAttemptPage() {
    return (
        <StudentPage>
            <PaperAttempt />
        </StudentPage>
    );
}
