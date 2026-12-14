"use client";

import React, { useEffect, useState, useCallback } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import StudentPage from '@/components/v2student/legacy/StudentPage';
import { Busy, PageHead, TypeChip } from '@/components/v2student/legacy/kit';
import { Button, Chip, SegmentedControl, useToast } from '@/ui/v2';
import { LinkButton as ButtonLink } from '@/components/v2student/legacy/LinkButton';
import { LeaderboardTable } from '@/components/LeaderboardTable';
import { AttemptHistory } from '@/components/AttemptHistory';
import { paperService } from '@/services/paperService';
import { leaderboardService } from '@/services/leaderboardService';
import { AttemptHistoryItem, PaperDto } from '@/types';
import { LeaderboardEntry } from '@/types/leaderboardTypes';

/**
 * Paper Details Page
 * Shows paper information, attempt history, and leaderboard
 */
function PaperDetails() {
    const toast = useToast();
    const params = useParams();
    const searchParams = useSearchParams();
    const paperId = parseInt(params.id as string);
    const bundleId = searchParams.get('bundleId');

    // Helper to get link with bundle context
    const getLink = (path: string) => {
        return bundleId ? `${path}?bundleId=${bundleId}` : path;
    };

    const [paper, setPaper] = useState<PaperDto | null>(null);
    const [attempts, setAttempts] = useState<AttemptHistoryItem[]>([]);
    const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadingAttempts, setLoadingAttempts] = useState(false);
    const [loadingLeaderboard, setLoadingLeaderboard] = useState(false);
    const [activeTab, setActiveTab] = useState<'history' | 'leaderboard'>('history');

    // Get current user ID from localStorage (set during login)
    const getCurrentUserId = () => {
        try {
            const userStr = localStorage.getItem('user');
            if (userStr) {
                const user = JSON.parse(userStr);
                return user.id;
            }
        } catch (err) {
            console.error('Error getting user ID:', err);
        }
        return undefined;
    };

    const currentUserId = getCurrentUserId();

    const fetchPaper = useCallback(async () => {
        try {
            setLoading(true);
            const data = await paperService.getPaper(paperId);
            setPaper(data);
        } catch (err: any) {
            console.error('Error fetching paper:', err);
            toast.push({ tone: 'pen', title: 'Failed to load paper details' });
        } finally {
            setLoading(false);
        }
    }, [paperId]);

    const fetchAttemptHistory = useCallback(async () => {
        try {
            setLoadingAttempts(true);
            const data = await paperService.getAttemptHistory(paperId);
            setAttempts(data);
        } catch (err: any) {
            console.error('Error fetching attempt history:', err);
            toast.push({ tone: 'pen', title: 'Failed to load attempt history' });
        } finally {
            setLoadingAttempts(false);
        }
    }, [paperId]);

    const fetchLeaderboard = useCallback(async () => {
        try {
            setLoadingLeaderboard(true);
            const data = await leaderboardService.getPaperLeaderboard(paperId, currentUserId);
            setLeaderboard(data);
        } catch (err: any) {
            console.error('Error fetching leaderboard:', err);
            // Don't show error for leaderboard - it's optional
        } finally {
            setLoadingLeaderboard(false);
        }
    }, [paperId, currentUserId]);

    useEffect(() => {
        if (paperId) {
            fetchPaper();
            fetchAttemptHistory();
            fetchLeaderboard();
        }
    }, [paperId, fetchPaper, fetchAttemptHistory, fetchLeaderboard]);

    return (
        <>
            <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-1 text-step--1 text-ink-soft">
                <Link href="/dashboard" className="v2-focus inline-flex min-h-[44px] items-center rounded-t-sm px-1 text-accent underline" data-inline-link>My bundles</Link>
                <span aria-hidden="true">/</span>
                <span aria-current="page" className="font-semibold text-ink">{paper?.name || 'Paper details'}</span>
            </nav>

            {loading ? <Busy label="Loading paper" /> : null}

            {!loading && paper ? (
                <>
                    <PageHead
                        title={paper.name}
                        lead={paper.description}
                        actions={
                            <>
                                <TypeChip type={paper.type} />
                                <Chip tone="review" icon={false}>{paper.maxFreeAttempts} free attempts</Chip>
                            </>
                        }
                    />
                    <div className="mb-8 flex flex-wrap gap-3">
                        <ButtonLink href={getLink(`/papers/${paperId}/past-attempts`)} variant="secondary">
                            View past attempts{attempts.length > 0 ? ` (${attempts.length})` : ''}
                        </ButtonLink>
                        <Button
                            variant="quiet"
                            onClick={() => {
                                fetchAttemptHistory();
                                fetchLeaderboard();
                            }}
                        >
                            Refresh
                        </Button>
                    </div>

                    <SegmentedControl<'history' | 'leaderboard'>
                        label="Paper sections"
                        value={activeTab}
                        onChange={setActiveTab}
                        options={[
                            { value: 'history', label: `My attempts${attempts.length ? ` (${attempts.length})` : ''}` },
                            { value: 'leaderboard', label: `Leaderboard${leaderboard.length ? ` (${leaderboard.length})` : ''}` },
                        ]}
                        className="mb-6"
                    />

                    {activeTab === 'history' ? (
                        <div id="attempt-history">
                            <AttemptHistory attempts={attempts} paperId={paperId} loading={loadingAttempts} bundleId={bundleId ? parseInt(bundleId) : undefined} videoUrl={paper?.videoUrl} />
                        </div>
                    ) : (
                        <div>
                            <h2 className="font-serif text-step-2 font-bold text-ink">Paper leaderboard</h2>
                            <p className="mb-4 max-w-prose text-step-0 text-ink-soft">
                                The best attempt from each student who has opted in to share their results. Complete an attempt and opt in to appear here.
                            </p>
                            <LeaderboardTable entries={leaderboard} currentUserId={currentUserId} loading={loadingLeaderboard} />
                        </div>
                    )}
                </>
            ) : null}
        </>
    );
}

export default function PaperDetailsPage() {
    return (
        <StudentPage>
            <PaperDetails />
        </StudentPage>
    );
}
