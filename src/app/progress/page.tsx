"use client";

import { useEffect, useState } from 'react';
import { progressService } from '@/services/progressService';
import { useAuth } from '@/context/AuthContext';
import StudentPage from '@/components/v2student/legacy/StudentPage';
import { Busy, Empty, PageHead } from '@/components/v2student/legacy/kit';
import { Callout, Chip, useToast } from '@/ui/v2';
import { serverDate } from '@/utils/serverTime';

/** Progress per paper. Reachable by URL; not in the main navigation (decision 5). */
function ProgressContent() {
    const { user } = useAuth();
    const toast = useToast();
    const [progress, setProgress] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        const fetchProgress = async () => {
            if (!user?.id) return;
            try {
                const data = await progressService.getProgress(user.id);
                setProgress(data);
            } catch (error) {
                setFailed(true);
                toast.push({ tone: 'pen', title: 'Failed to load progress' });
            } finally {
                setLoading(false);
            }
        };
        fetchProgress();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [user?.id]);

    return (
        <>
            <PageHead title="Your progress" />
            {loading ? <Busy label="Loading your progress" /> : null}
            {failed ? <Callout tone="pen" title="Failed to load progress">Please try again in a moment.</Callout> : null}
            {!loading && !failed && progress.length === 0 ? <Empty title="Nothing to show yet">Attempt a paper and your progress will appear here.</Empty> : null}
            {!loading && progress.length > 0 ? (
                <div className="v2-scroll-x rounded-t-lg border border-line bg-surface-raised" data-scroll-x tabIndex={0} role="group" aria-label="Progress table, scrolls sideways on small screens">
                    <table className="w-full min-w-[36rem] border-collapse text-left text-step-0">
                        <caption className="v2-sr-only">Progress by paper</caption>
                        <thead>
                            <tr className="border-b border-line bg-surface-sunken">
                                {['Paper', 'Status', 'Completion', 'Time spent (min)', 'Last updated'].map((h) => (
                                    <th key={h} scope="col" className="px-3 py-3 font-semibold text-ink">{h}</th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {progress.map((p) => (
                                <tr key={p.id} className="border-b border-line last:border-0">
                                    <td className="px-3 py-3 tabular-nums text-ink">{p.paperId}</td>
                                    <td className="px-3 py-3">
                                        <Chip tone={p.status === 'COMPLETED' ? 'positive' : 'caution'}>{p.status === 'COMPLETED' ? 'Completed' : p.status === 'IN_PROGRESS' ? 'In progress' : p.status}</Chip>
                                    </td>
                                    <td className="px-3 py-3 tabular-nums text-ink">{p.completionPercentage}%</td>
                                    <td className="px-3 py-3 tabular-nums text-ink">{p.timeSpentMinutes}</td>
                                    <td className="px-3 py-3 tabular-nums text-ink-soft">{serverDate(p.updatedAt).toLocaleDateString()}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            ) : null}
        </>
    );
}

export default function ProgressPage() {
    return (
        <StudentPage>
            <ProgressContent />
        </StudentPage>
    );
}
