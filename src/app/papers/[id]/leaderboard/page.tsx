"use client";

import React, { useEffect, useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import { LeaderboardTable } from '@/components/LeaderboardTable';
import { leaderboardService } from '@/services/leaderboardService';
import { paperService } from '@/services/paperService';
import { LeaderboardEntry } from '@/types/leaderboardTypes';
import { PaperDto } from '@/types';
import StudentPage from '@/components/v2student/legacy/StudentPage';
import { Busy, Empty, PageHead } from '@/components/v2student/legacy/kit';
import { Button, Callout, Card } from '@/ui/v2';
import { LinkButton as ButtonLink } from '@/components/v2student/legacy/LinkButton';

/** Leaderboard for one paper: rankings of students who chose to share their results. */
function PaperLeaderboard() {
    const params = useParams();
    const paperId = parseInt(params.id as string);

    const [paper, setPaper] = useState<PaperDto | null>(null);
    const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const fetchPaperData = useCallback(async () => {
        try {
            setPaper(await paperService.getPaper(paperId));
        } catch (err: any) {
            console.error('Error fetching paper:', err);
        }
    }, [paperId]);

    const fetchLeaderboard = useCallback(async () => {
        try {
            setLoading(true);
            setError(null);
            setLeaderboard(await leaderboardService.getPaperLeaderboard(paperId));
        } catch (err: any) {
            console.error('Error fetching leaderboard:', err);
            setError('Failed to load leaderboard. Please try again.');
        } finally {
            setLoading(false);
        }
    }, [paperId]);

    useEffect(() => {
        if (paperId) {
            fetchPaperData();
            fetchLeaderboard();
        }
    }, [paperId, fetchPaperData, fetchLeaderboard]);

    if (loading) return <Busy label="Loading leaderboard" />;

    if (error) {
        return (
            <Callout tone="pen" title="Unable to load the leaderboard">
                <p>{error}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                    <Button onClick={fetchLeaderboard}>Try again</Button>
                    <ButtonLink href={`/papers/${paperId}`} variant="secondary">Back to paper</ButtonLink>
                </div>
            </Callout>
        );
    }

    return (
        <>
            <ButtonLink href={`/papers/${paperId}`} variant="quiet" className="mb-2 -ml-4">Back to paper</ButtonLink>
            <PageHead title={`${paper?.name || 'Paper'}: leaderboard`} lead="See how you rank against other students who chose to share their results." />

            {leaderboard.length === 0 ? (
                <Empty title="No leaderboard data yet" href={`/papers/${paperId}/attempt`} action="Attempt this paper">
                    Students need to attempt this paper and opt in to appear here. Want to be the first?
                </Empty>
            ) : (
                <LeaderboardTable entries={leaderboard} loading={false} />
            )}

            <Card className="mt-8 flex flex-col items-start gap-3 p-5">
                <h2 className="font-serif text-step-2 font-bold text-ink">Want to improve your ranking?</h2>
                <p className="max-w-prose text-step-0 text-ink-soft">Attempt this paper again to try for a better score.</p>
                <div className="flex flex-wrap gap-2">
                    <ButtonLink href={`/papers/${paperId}/attempt`}>Attempt again</ButtonLink>
                    <ButtonLink href={`/papers/${paperId}`} variant="secondary">Back to paper</ButtonLink>
                </div>
            </Card>
        </>
    );
}

export default function PaperLeaderboardPage() {
    return (
        <StudentPage>
            <PaperLeaderboard />
        </StudentPage>
    );
}
