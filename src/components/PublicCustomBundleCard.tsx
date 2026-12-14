"use client";

import React, { useState } from 'react';
import { CustomBundleDto } from '@/services/customBundleService';
import PayHereCheckout from '@/components/PayHereCheckout';
import { Button, Card, Chip } from '@/ui/v2';
import { money } from '@/components/v2student/legacy/kit';

interface PublicCustomBundleCardProps {
    bundle: CustomBundleDto;
}

/** A student-made bundle on the shelf. Same card shape as the standard bundles; "Student made" is a word, not a colour. */
export const PublicCustomBundleCard: React.FC<PublicCustomBundleCardProps> = ({ bundle }) => {
    const [showPayment, setShowPayment] = useState(false);

    return (
        <>
            <Card className="flex h-full flex-col overflow-hidden !p-0" data-testid="custom-bundle-card">
                <div className="flex flex-1 flex-col gap-2 p-4">
                    <div className="flex flex-wrap items-center gap-1.5">
                        <Chip tone="review" icon={false}>Student made</Chip>
                        <Chip tone="neutral" icon={false}>{bundle.paperIds.length} {bundle.paperIds.length === 1 ? 'paper' : 'papers'}</Chip>
                    </div>
                    <h3 className="font-serif text-step-1 font-bold leading-snug text-ink [overflow-wrap:anywhere]">{bundle.name}</h3>
                    <p className="text-step--1 text-ink-soft">by {bundle.creatorName || 'a student'}</p>
                    <p className="line-clamp-3 text-step-0 text-ink-soft [overflow-wrap:anywhere]">{bundle.description || 'No description provided.'}</p>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-surface-sunken px-4 py-3">
                    <p className="font-serif text-step-2 font-bold tabular-nums text-ink">
                        <span className="v2-sr-only">Price </span>
                        {money(bundle.totalPrice)}
                    </p>
                    {/* WALLET_DISABLED: card payment only */}
                    <Button onClick={() => setShowPayment(true)} aria-label={`Pay with card for ${bundle.name}`}>Pay with card</Button>
                </div>
            </Card>
            <PayHereCheckout
                visible={showPayment}
                amount={bundle.totalPrice || 0}
                description={`Custom Bundle: ${bundle.name}`}
                order={{ kind: 'CUSTOM_BUNDLE', customBundleId: bundle.id }}
                onClose={() => setShowPayment(false)}
            />
        </>
    );
};
