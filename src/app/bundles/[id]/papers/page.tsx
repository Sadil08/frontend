"use client";

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Spin, message } from 'antd';
import { ArrowLeftOutlined } from '@ant-design/icons';
import { paperService } from '@/services/paperService';
import { bundleService } from '@/services/bundleService';
import { PaperCard } from '@/components/PaperCard';
import { PaperDto, PaperBundleDetailDto } from '@/types';
import Header from '@/components/Header';
import { Button } from 'antd';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080';

export default function BundlePapers() {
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
                message.error('Failed to load papers');
            } finally {
                setLoading(false);
            }
        };
        if (id) fetchData();
    }, [id]);

    const handleAttempt = (paperId: number) => {
        router.push(`/papers/${paperId}/attempt`);
    };

    if (loading) return <div className="flex justify-center p-12"><Spin size="large" /></div>;

    return (
        <div className="min-h-screen bg-gray-50">

            <div className="max-w-7xl mx-auto p-6">
                <Button
                    type="text"
                    icon={<ArrowLeftOutlined />}
                    onClick={() => router.push('/dashboard')}
                    className="mb-4"
                >
                    Back to Dashboard
                </Button>

                <div className="mb-8">
                    <h1 className="text-3xl font-bold text-gray-900">{bundle?.name} - Papers</h1>
                    <p className="text-gray-600 mt-2">Select a paper to attempt</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {papers.map((paper) => (
                        <PaperCard
                            key={paper.id}
                            paper={paper}
                            attemptsRemaining={attemptInfo[paper.id]?.remainingAttempts ?? paper.maxFreeAttempts}
                            maxAttempts={attemptInfo[paper.id]?.maxAttempts}
                            hasAttempted={attemptedPapers.has(paper.id)}
                            inProgressAttemptId={inProgressAttempts[paper.id]}
                            bundleId={Number(id)}
                        />
                    ))}
                </div>
            </div>
        </div>
    );
}

