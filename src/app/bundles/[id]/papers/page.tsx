"use client";

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { paperService } from '@/services/paperService';
import { bundleService } from '@/services/bundleService';
import { PaperCard } from '@/components/PaperCard';
import { PaperDto, PaperBundleDetailDto } from '@/types';
import StudentPage from '@/components/v2student/legacy/StudentPage';
import { Busy, PageHead } from '@/components/v2student/legacy/kit';
import { useToast } from '@/ui/v2';
import { LinkButton as ButtonLink } from '@/components/v2student/legacy/LinkButton';
import { API_URL } from '@/utils/apiUrl';


function BundlePapersContent() {
    const toast = useToast();
    const { id } = useParams();
    const router = useRouter();
    const [papers, setPapers] = useState<PaperDto[]>([]);
    const [bundle, setBundle] = useState<PaperBundleDetailDto | null>(null);
    const [attemptedPapers, setAttemptedPapers] = useState<Set<number>>(new Set());
    const [attemptInfo, setAttemptInfo] = useState<Record<number, { remainingAttempts: number; maxAttempts: number }>>({});
    const [inProgressAttempts, setInProgressAttempts] = useState<Record<number, number>>({}); // paperId -> attemptId
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchData = async () => {
            try {
                // Only owners can attempt papers; everyone else goes to the detail page (buy / log in).
                try {
                    const mine = await bundleService.getMyBundles();
                    if (!mine.some(b => b.bundleId === Number(id))) {
                        router.replace(`/bundles/${id}`);
                        return;
                    }
                } catch {
                    router.replace(`/bundles/${id}`);
                    return;
                }
                const bundleData = await bundleService.getBundle(Number(id));
                setBundle(bundleData);
                const papersData = bundleData.papers || [];
                setPapers(papersData);

                // Check which papers have been attempted AND check for in-progress attempts
                // Use bundle-scoped filtering
                const bundleIdNum = Number(id);
                const attempted = new Set<number>();
                const inProgress: Record<number, number> = {};

                for (const paper of papersData) {
                    try {
                        const attempts = await paperService.getAttemptHistory(paper.id, bundleIdNum);
                        if (attempts.length > 0) {
                            attempted.add(paper.id);

                            // Check if latest attempt is IN_PROGRESS
                            const latestAttempt = attempts[0];
                            if (latestAttempt.status === 'IN_PROGRESS') {
                                inProgress[paper.id] = latestAttempt.id;
                            }
                        }
                    } catch (err) {
                        // If we can't check attempts, assume not attempted
                        console.log(`Could not check attempts for paper ${paper.id}:`, err);
                    }
                }
                setAttemptedPapers(attempted);
                setInProgressAttempts(inProgress);

                // Fetch attempt info for all papers (bundle-scoped)
                if (papersData.length > 0) {
                    try {
                        const token = localStorage.getItem('token')?.trim();
                        if (token) {
                            const paperIds = papersData.map(p => p.id).join(',');
                            const response = await fetch(
                                `${API_URL}/api/papers/attempt-info?paperIds=${paperIds}&bundleId=${bundleIdNum}`,
                                { headers: { Authorization: `Bearer ${token}` } }
                            );
                            if (response.ok) {
                                const data = await response.json();
                                // Convert to simpler format
                                const info: Record<number, { remainingAttempts: number; maxAttempts: number }> = {};
                                Object.keys(data).forEach(key => {
                                    const paperId = parseInt(key);
                                    info[paperId] = {
                                        remainingAttempts: data[key].remainingAttempts,
                                        maxAttempts: data[key].maxAttempts
                                    };
                                });
                                setAttemptInfo(info);
                            }
                        }
                    } catch (err) {
                        console.error('Failed to fetch attempt info:', err);
                    }
                }
            } catch (error) {
                toast.push({ tone: 'pen', title: 'Failed to load papers' });
            } finally {
                setLoading(false);
            }
        };
        if (id) fetchData();
    }, [id]);

    if (loading) return <Busy label="Loading papers" />;

    return (
        <>
            <ButtonLink href="/dashboard" variant="quiet" className="mb-2 -ml-4">Back to my bundles</ButtonLink>
            <PageHead title={`${bundle?.name ?? 'Bundle'}: papers`} lead="Select a paper to attempt." />
            <ul className="v2s-grid-cards" aria-label="Papers">
                {papers.map((paper) => (
                    <li key={paper.id}>
                        <PaperCard
                            paper={paper}
                            attemptsRemaining={attemptInfo[paper.id]?.remainingAttempts ?? paper.maxFreeAttempts}
                            maxAttempts={attemptInfo[paper.id]?.maxAttempts}
                            hasAttempted={attemptedPapers.has(paper.id)}
                            inProgressAttemptId={inProgressAttempts[paper.id]}
                            bundleId={Number(id)}
                        />
                    </li>
                ))}
            </ul>
        </>
    );
}

export default function BundlePapers() {
    return (
        <StudentPage>
            <BundlePapersContent />
        </StudentPage>
    );
}
