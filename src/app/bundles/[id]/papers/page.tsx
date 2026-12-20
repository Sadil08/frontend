"use client";

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { bundleService } from '@/services/bundleService';
import BundleWorkList from '@/components/BundleWorkList';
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
    const [loading, setLoading] = useState(true);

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
                setBundle(await bundleService.getBundle(bundleId));
            } catch {
                toast.push({ tone: 'pen', title: 'Failed to load papers' });
            } finally {
                setLoading(false);
            }
        };
        if (id) fetchData();
    }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

    if (loading) return <Busy label="Loading papers" />;

    return (
        <>
            <ButtonLink href="/dashboard" variant="quiet" className="mb-2 -ml-4">Back to my bundles</ButtonLink>
            <PageHead title={`${bundle?.name ?? 'Bundle'}: papers`} lead="Answer a paper by typing, writing or photographing your work. It is marked against the official answers." />
            <BundleWorkList bundleId={bundleId} />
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
