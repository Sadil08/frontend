"use client";

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { PaperCard } from '@/components/PaperCard';
import StudentPage from '@/components/v2student/legacy/StudentPage';
import { Busy, Empty, PageHead, TypeChip } from '@/components/v2student/legacy/kit';
import { isFreePrice, priceWord } from '@/components/credits/v2/creditsModel';
import { useCart } from '@/context/CartContext';
import { Button, Callout, Card, Chip, useToast } from '@/ui/v2';
import { LinkButton as ButtonLink } from '@/components/v2student/legacy/LinkButton';
import { bundleService } from '@/services/bundleService';
import { paperService } from '@/services/paperService';
import { PaperBundleDetailDto, PaperDto } from '@/types';
import type { AttemptInfo } from '@/types/attemptTypes';

/**
 * Bundle Detail Page
 * Displays bundle details and papers if purchased, or purchase option
 */
function BundleDetail() {
    const toast = useToast();
    const { addToCart, items } = useCart();
    const params = useParams();
    const router = useRouter();
    const bundleId = parseInt(params.id as string);

    const [bundle, setBundle] = useState<PaperBundleDetailDto | null>(null);
    const [papers, setPapers] = useState<PaperDto[]>([]);
    const [attemptedPapers, setAttemptedPapers] = useState<Set<number>>(new Set());
    const [attemptInfo, setAttemptInfo] = useState<Record<string, AttemptInfo>>({});
    const [hasAccess, setHasAccess] = useState(false);
    const [loading, setLoading] = useState(true);
    const [purchasing, setPurchasing] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const fetchBundleData = useCallback(async () => {
        try {
            setLoading(true);
            setError(null);

            // Fetch bundle details
            const bundleData = await bundleService.getBundle(bundleId);
            setBundle(bundleData);

            // Check access
            try {
                const myBundles = await bundleService.getMyBundles();
                const access = myBundles.find(b => b.bundleId === bundleId);
                setHasAccess(!!access);

                if (access) {
                    // If purchased, fetch papers
                    const papersData = await paperService.getBundlePapers(bundleId);
                    setPapers(papersData);

                    // Check which papers have been attempted (bundle-scoped)
                    const attempted = new Set<number>();
                    for (const paper of papersData) {
                        try {
                            const attempts = await paperService.getAttemptHistory(paper.id, bundleId);
                            if (attempts.length > 0) {
                                attempted.add(paper.id);
                            }
                        } catch (err) {
                            // If we can't check attempts, assume not attempted
                            console.log(`Could not check attempts for paper ${paper.id}:`, err);
                        }
                    }
                    setAttemptedPapers(attempted);
                    try {
                        if (papersData.length > 0) setAttemptInfo(await paperService.getAttemptInfo(papersData.map((p) => p.id), bundleId));
                    } catch {
                        // without the counts the cards still work, they just do not say how many are left
                    }
                }
            } catch (err) {
                console.error('Error checking access:', err);
                // Continue showing bundle details even if access check fails (assume no access)
            }
        } catch (err: any) {
            console.error('Error fetching bundle:', err);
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

    const handlePurchase = async () => {
        try {
            setPurchasing(true);
            await bundleService.purchaseBundle(bundleId);
            toast.push({ tone: 'positive', title: 'Bundle purchased' });
            setHasAccess(true);
            fetchBundleData(); // Refresh to get papers
        } catch (err: any) {
            console.error('Error purchasing bundle:', err);
            if (err.response?.status === 402) {
                toast.push({ tone: 'info', title: 'This bundle costs credits', body: 'Add it to your cart and check out.' });
                return;
            }
            toast.push({ tone: 'pen', title: err.response?.data?.message || 'Failed to purchase bundle' });
        } finally {
            setPurchasing(false);
        }
    };

    const free = bundle ? isFreePrice(bundle.price) : false;
    const inCart = bundle ? items.some((i) => i.id === bundle.id) : false;
    const buyButton = !bundle ? null : free ? (
        <Button size="lg" loading={purchasing} loadingLabel="Adding" onClick={handlePurchase}>Get it free</Button>
    ) : inCart ? (
        <ButtonLink href="/cart" variant="secondary" size="lg">In your cart, view</ButtonLink>
    ) : (
        <Button size="lg" onClick={() => addToCart({ id: bundle.id, name: bundle.name, price: Number(bundle.price) || 0, description: bundle.description ?? '' })}>
            Add to cart, {priceWord(bundle.price)}
        </Button>
    );

    return (
        <>
            <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-1 text-step--1 text-ink-soft">
                <Link href="/dashboard" className="v2-focus inline-flex min-h-[44px] items-center rounded-t-sm px-1 text-accent underline" data-inline-link>My bundles</Link>
                <span aria-hidden="true">/</span>
                <span aria-current="page" className="font-semibold text-ink">{bundle?.name || 'Bundle'}</span>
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
                        lead={bundle.description}
                        actions={
                            <>
                                <p className="font-serif text-step-3 font-bold tabular-nums text-ink"><span className="v2-sr-only">Price </span>{priceWord(bundle.price)}</p>
                                {hasAccess ? (
                                    <Chip tone="positive">Purchased</Chip>
                                ) : (
                                    {buyButton}
                                )}
                            </>
                        }
                    />
                    <div className="mb-8 flex flex-wrap gap-2">
                        <Chip tone="neutral" icon={false}>{bundle.examTypeName}</Chip>
                        <TypeChip type={bundle.type} />
                        {bundle.isPastPaper ? <Chip tone="caution" icon={false}>Past paper</Chip> : null}
                    </div>

                    {hasAccess ? (
                        <section aria-labelledby="papers-h">
                            <h2 id="papers-h" className="mb-4 font-serif text-step-2 font-bold text-ink">
                                Included papers <span className="text-ink-soft">({papers.length})</span>
                            </h2>
                            {papers.length > 0 ? (
                                <ul className="v2s-grid-cards">
                                    {papers.map((paper) => (
                                        <li key={paper.id}>
                                            <PaperCard paper={paper} attemptsRemaining={attemptInfo[String(paper.id)]?.remainingAttempts ?? paper.maxFreeAttempts} maxAttempts={attemptInfo[String(paper.id)]?.maxAttempts} inProgressAttemptId={attemptInfo[String(paper.id)]?.inProgressAttemptId} hasAttempted={attemptedPapers.has(paper.id)} disabled={false} bundleId={bundleId} />
                                        </li>
                                    ))}
                                </ul>
                            ) : (
                                <Empty title="No papers yet">No papers are available in this bundle yet.</Empty>
                            )}
                        </section>
                    ) : (
                        <Card className="flex flex-col items-start gap-3 p-6">
                            <h2 className="font-serif text-step-2 font-bold text-ink">Unlock full access</h2>
                            <p className="max-w-prose text-step-0 text-ink-soft">
                                Purchase this bundle to open all {papers.length > 0 ? papers.length : ''} papers and get feedback on your attempts.
                            </p>
                            {buyButton}
                        </Card>
                    )}
                </>
            ) : null}
        </>
    );
}

export default function BundleDetailPage() {
    return (
        <StudentPage>
            <BundleDetail />
        </StudentPage>
    );
}
