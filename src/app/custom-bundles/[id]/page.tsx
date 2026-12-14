"use client";

import React, { useEffect, useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { PaperCard } from '@/components/PaperCard';
import StudentPage from '@/components/v2student/legacy/StudentPage';
import { Busy, Empty, PageHead, money } from '@/components/v2student/legacy/kit';
import { Callout, Chip, useToast } from '@/ui/v2';
import { LinkButton as ButtonLink } from '@/components/v2student/legacy/LinkButton';
import { customBundleService, CustomBundleDto } from '@/services/customBundleService';
import { paperService } from '@/services/paperService';
import { PaperDto, AttemptInfo } from '@/types';

/**
 * Custom Bundle Detail Page
 * Displays papers within a custom bundle
 */
function CustomBundleDetail() {
    const toast = useToast();
    const params = useParams();
    // Safely parse ID
    const parseId = (id: string | string[]): number => {
        if (Array.isArray(id)) return parseInt(id[0]);
        return parseInt(id);
    };
    const bundleId = parseId(params.id as string);

    const [bundle, setBundle] = useState<CustomBundleDto | null>(null);
    const [papers, setPapers] = useState<PaperDto[]>([]);
    const [attemptInfos, setAttemptInfos] = useState<Record<string, AttemptInfo>>({});
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // Track attempt status
    const [attemptedPapers, setAttemptedPapers] = useState<Set<number>>(new Set());

    const fetchBundleData = useCallback(async () => {
        try {
            setLoading(true);
            setError(null);

            // Fetch bundle details
            const bundleData = await customBundleService.getBundleById(bundleId);
            setBundle(bundleData);

            // Set papers directly from bundle response
            if (bundleData.papers && bundleData.papers.length > 0) {
                setPapers(bundleData.papers);

                // Fetch attempt info for these papers in this custom bundle context
                try {
                    const paperIds = bundleData.papers.map(p => p.id);
                    const infoMap = await paperService.getAttemptInfo(paperIds, undefined, bundleId);
                    setAttemptInfos(infoMap);
                } catch (e) {
                    console.error("Failed to load attempt info", e);
                }
            } else {
                setPapers([]);
            }

        } catch (err: any) {
            console.error('Error fetching custom bundle:', err);
            setError(err.response?.data?.message || 'Failed to load bundle');
            toast.push({ tone: 'pen', title: 'Failed to load bundle details' });
        } finally {
            setLoading(false);
        }
    }, [bundleId]);

    useEffect(() => {
        if (bundleId) {
            fetchBundleData();
        }
    }, [bundleId, fetchBundleData]);

    const statusWord = bundle?.status === 'APPROVED' ? 'Approved' : bundle?.status === 'PURCHASED' ? 'Purchased' : 'Created';
    return (
        <>
            <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-1 text-step--1 text-ink-soft">
                <Link href="/dashboard" className="v2-focus inline-flex min-h-[44px] items-center rounded-t-sm px-1 text-accent underline" data-inline-link>My bundles</Link>
                <span aria-hidden="true">/</span>
                <span aria-current="page" className="font-semibold text-ink">{bundle?.name || 'Custom bundle'}</span>
            </nav>

            {loading ? <Busy label="Loading bundle" /> : null}

            {error && !loading ? (
                <Callout tone="pen" title="Failed to load bundle">
                    <p>{error}</p>
                    <ButtonLink href="/dashboard" variant="secondary" className="mt-3">Back to my bundles</ButtonLink>
                </Callout>
            ) : null}

            {!loading && !error && bundle ? (
                <>
                    <PageHead
                        title={bundle.name}
                        lead={bundle.description || 'No description provided.'}
                        actions={
                            <>
                                <Chip tone={bundle.status === 'APPROVED' ? 'positive' : 'neutral'} icon={bundle.status === 'APPROVED' ? 'tick' : false}>{statusWord}</Chip>
                                <p className="font-serif text-step-3 font-bold tabular-nums text-ink"><span className="v2-sr-only">Total value </span>{money(bundle.totalPrice)}</p>
                            </>
                        }
                    />
                    <p className="-mt-3 mb-6 text-step--1 text-ink-soft">Created by {bundle.creatorName}</p>

                    <section aria-labelledby="papers-h">
                        <h2 id="papers-h" className="mb-4 font-serif text-step-2 font-bold text-ink">
                            Included papers <span className="text-ink-soft">({papers.length})</span>
                        </h2>
                        {papers.length > 0 ? (
                            <ul className="v2s-grid-cards">
                                {papers.map((paper) => {
                                    const info = attemptInfos[paper.id];
                                    return (
                                        <li key={paper.id}>
                                            <PaperCard
                                                paper={paper}
                                                attemptsRemaining={info ? info.remainingAttempts : 2}
                                                maxAttempts={info ? info.maxAttempts : 2}
                                                hasAttempted={info ? info.attemptsMade > 0 : false}
                                                disabled={info ? !info.canAttempt : false}
                                                inProgressAttemptId={info?.inProgressAttemptId}
                                                customBundleId={bundleId}
                                            />
                                        </li>
                                    );
                                })}
                            </ul>
                        ) : (
                            <Empty title="No papers here">No papers found in this bundle.</Empty>
                        )}
                    </section>
                </>
            ) : null}
        </>
    );
}

export default function CustomBundleDetailPage() {
    return (
        <StudentPage>
            <CustomBundleDetail />
        </StudentPage>
    );
}
