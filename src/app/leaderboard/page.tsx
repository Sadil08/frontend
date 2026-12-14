"use client";

import { useEffect, useState } from 'react';
import { leaderboardService } from '@/services/leaderboardService';
import { LeaderboardTable } from '@/components/LeaderboardTable';
import StudentPage from '@/components/v2student/legacy/StudentPage';
import { PageHead } from '@/components/v2student/legacy/kit';
import { Callout, useToast } from '@/ui/v2';

/** Overall leaderboard. Reachable by URL; not in the main navigation (decision 5). */
function LeaderboardContent() {
    const toast = useToast();
    const [entries, setEntries] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        const fetchLeaderboard = async () => {
            try {
                const data = await leaderboardService.getLeaderboard();
                setEntries(data);
            } catch (error) {
                setFailed(true);
                toast.push({ tone: 'pen', title: 'Failed to load leaderboard' });
            } finally {
                setLoading(false);
            }
        };
        fetchLeaderboard();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    return (
        <>
            <PageHead title="Leaderboard" lead="Students who chose to share their results." />
            {failed ? <Callout tone="pen" title="Failed to load the leaderboard">Please try again in a moment.</Callout> : <LeaderboardTable entries={entries} loading={loading} />}
        </>
    );
}

export default function LeaderboardPage() {
    return (
        <StudentPage access="any">
            <LeaderboardContent />
        </StudentPage>
    );
}
