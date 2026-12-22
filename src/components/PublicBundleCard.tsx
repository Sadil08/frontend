"use client";

import { isFreePrice, priceWord } from '@/components/credits/v2/creditsModel';
import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { bundleService } from '@/services/bundleService';
import { useToast } from '@/ui/v2';
import { PaperBundleSummaryDto } from '@/types';
import { useCart } from '@/context/CartContext';
import { Button, Card, Chip } from '@/ui/v2';
import { LinkButton as ButtonLink } from '@/components/v2student/legacy/LinkButton';
import { TypeChip } from '@/components/v2student/legacy/kit';

interface PublicBundleCardProps {
    bundle: PaperBundleSummaryDto;
    /** The signed-in student already has this bundle */
    owned?: boolean;
}

/** One bundle on the shelf: name links to the detail page; the footer has the buy or open action. */
export const PublicBundleCard: React.FC<PublicBundleCardProps> = ({ bundle, owned = false }) => {
    const { addToCart, items } = useCart();
    const isInCart = items.some((item) => item.id === bundle.id);
    const free = isFreePrice(bundle.price);
    const router = useRouter();
    const toast = useToast();
    const [claiming, setClaiming] = useState(false);

    // A free bundle never needs the cart: it is claimed straight away.
    const claim = async () => {
        setClaiming(true);
        try {
            await bundleService.purchaseBundle(bundle.id);
            router.push(`/bundles/${bundle.id}`);
        } catch {
            toast.push({ tone: 'pen', title: 'Could not add this bundle. Please try again.' });
            setClaiming(false);
        }
    };

    const handleAddToCart = async () => {
        await addToCart({
            id: bundle.id,
            name: bundle.name,
            price: typeof bundle.price === 'number' ? bundle.price : 0,
            description: bundle.description,
        });
    };

    return (
        <Card className="flex h-full flex-col gap-3 overflow-hidden !p-0" data-testid="bundle-card">
            <div className="flex flex-1 flex-col gap-2 p-4">
                <div className="flex flex-wrap gap-1.5">
                    {bundle.examType ? <Chip tone="neutral" icon={false}>{bundle.examType}</Chip> : null}
                    <TypeChip type={bundle.type} />
                    {bundle.isPastPaper ? <Chip tone="caution" icon={false}>Past paper</Chip> : null}
                </div>
                <h3 className="font-serif text-step-1 font-bold leading-snug text-ink [overflow-wrap:anywhere]">
                    <Link href={`/bundles/${bundle.id}`} className="v2-focus inline-flex min-h-[44px] items-center rounded-t-sm text-ink no-underline hover:underline">{bundle.name}</Link>
                </h3>
                <p className="line-clamp-3 text-step-0 text-ink-soft [overflow-wrap:anywhere]">{bundle.description}</p>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-surface-sunken px-4 py-3">
                <p className="font-serif text-step-2 font-bold tabular-nums text-ink">
                    <span className="v2-sr-only">Price </span>
                    {priceWord(bundle.price)}
                </p>
                {owned ? (
                    <ButtonLink href={`/bundles/${bundle.id}`} variant="secondary">Owned, open</ButtonLink>
                ) : isInCart ? (
                    <ButtonLink href="/cart" variant="secondary">In cart, view</ButtonLink>
                ) : free ? (
                    <Button loading={claiming} loadingLabel="Adding" onClick={claim} aria-label={`Get ${bundle.name} for free`}>Get it free</Button>
                ) : (
                    <Button onClick={handleAddToCart} aria-label={`Add ${bundle.name} to cart`}>Add to cart</Button>
                )}
            </div>
        </Card>
    );
};
