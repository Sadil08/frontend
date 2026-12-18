"use client";

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { bundleWorkService, type BundleWorkPaper } from '@/services/bundleWorkService';
import { bundleService } from '@/services/bundleService';
import { BundleWorkCard } from '@/components/BundleWorkCard';
import { PaperBundleDetailDto } from '@/types';
import StudentPage from '@/components/v2student/legacy/StudentPage';
import { Busy, PageHead } from '@/components/v2student/legacy/kit';
import { useToast } from '@/ui/v2';
import { LinkButton as ButtonLink } from '@/components/v2student/legacy/LinkButton';


function BundlePapersContent() {
    const toast = useToast();
    const { id } = useParams();
    const router = useRouter();
    const bundleId = Number(id);
    const [bundle, setBundle] = useState<PaperBundleDetailDto | null>(null);
    const [work, setWork] = useState<BundleWorkPaper[]>([]);
    const [loading, setLoading] = useState(true);
    const [busyPaper, setBusyPaper] = useState<number | null>(null);

    useEffect(() => {
        const fetchData = async () => {
            try {
                // Only owners can attempt papers; everyone else goes to the detail page (buy / log in).
                try {
                    const mine = await bundleService.getMyBundles();
                    if (!mine.some(b => b.bundleId === bundleId)) {
                        router.replace(`/bundles/${id}`);
                        return;
                    }
                } catch {
                    router.replace(`/bundles/${id}`);
                    return;
                }
                const [bundleData, state] = await Promise.all([bundleService.getBundle(bundleId), bundleWorkService.list(bundleId)]);
                setBundle(bundleData);
                setWork(state);
            } catch {
                toast.push({ tone: 'pen', title: 'Failed to load papers' });
            } finally {
                setLoading(false);
            }
        };
        if (id) fetchData();
    }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

    const start = async (paperId: number) => {
        setBusyPaper(paperId);
        try {
            const made = await bundleWorkService.start(bundleId, paperId);
            router.push(`/my-papers/${made.id}/workspace`);
        } catch (e) {
            toast.push({ tone: 'pen', title: e instanceof Error ? e.message : 'Could not open the paper' });
            setBusyPaper(null);
        }
    };

    if (loading) return <Busy label="Loading papers" />;

    return (
        <>
            <ButtonLink href="/dashboard" variant="quiet" className="mb-2 -ml-4">Back to my bundles</ButtonLink>
            <PageHead title={`${bundle?.name ?? 'Bundle'}: papers`} lead="Answer a paper by typing, writing or photographing your work. It is marked against the official answers." />
            <ul className="v2s-grid-cards" aria-label="Papers">
                {work.map((paper) => (
                    <li key={paper.paperId}>
                        <BundleWorkCard paper={paper} busy={busyPaper === paper.paperId} onStart={() => start(paper.paperId)} />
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
