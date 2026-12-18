"use client";

import Link from 'next/link';
import React, { useEffect, useRef, useState } from 'react';
import { notifyCreditsChanged } from '@/components/credits/events';
import { creditWord } from '@/components/credits/v2/creditsModel';
import { creditService } from '@/services/creditService';
import { paymentService, PurchaseRequest } from '@/services/paymentService';
import { Button, ButtonLink, Callout, Card, Sheet } from '@/ui/v2';

interface CreditCheckoutProps {
    visible: boolean;
    /** Display only. The server works out the real price. */
    credits: number;
    description: string;
    order: PurchaseRequest;
    onClose: () => void;
    onBought?: () => void;
}

/** Confirmation step for spending credits on bundles or attempts. */
const CreditCheckout: React.FC<CreditCheckoutProps> = ({ visible, order, onClose, onBought, ...props }) => {
    // What was confirmed stays on screen after buying, when the cart or draft behind it has already emptied.
    const [confirmed, setConfirmed] = useState<{ credits: number; description: string } | null>(null);
    const { credits, description } = confirmed ?? props;
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [done, setDone] = useState(false);
    const [own, setOwn] = useState<number | null>(null); // credits that are not the free trial's
    const requestId = useRef('');

    useEffect(() => {
        if (!visible) return;
        let gone = false;
        requestId.current = crypto.randomUUID();
        setDone(false);
        setConfirmed(null);
        setError(null);
        setOwn(null);
        creditService.getCredits().then(
            (c) => !gone && setOwn(Math.floor((c.aiCredits ?? 0) - (c.trialCredits ?? 0))),
            () => undefined, // the server still refuses what cannot be paid
        );
        return () => { gone = true; };
    }, [visible]);

    const short = own !== null && own < credits;

    const buy = async () => {
        setBusy(true);
        setError(null);
        setConfirmed({ credits, description });
        try {
            await paymentService.buy(order, requestId.current);
            setDone(true);
            notifyCreditsChanged();
            onBought?.();
        } catch (e: any) {
            setError(e?.response?.status === 402
                ? 'You do not have enough credits. Free trial credits cannot be used for bundles.'
                : e?.response?.data?.error || e?.response?.data?.message || 'The purchase did not go through. Nothing was charged.');
        } finally {
            setBusy(false);
        }
    };

    return (
        <Sheet open={visible} onClose={() => (busy ? undefined : onClose())} title="Buy with credits">
            <div className="flex flex-col gap-4">
                <Card className="bg-surface-sunken">
                    <dl className="flex flex-col gap-2">
                        <div className="flex flex-wrap justify-between gap-x-4">
                            <dt className="text-step-0 text-ink-soft">Item</dt>
                            <dd className="font-semibold text-ink [overflow-wrap:anywhere]">{description}</dd>
                        </div>
                        <div className="flex flex-wrap items-baseline justify-between gap-x-4 border-t border-line pt-2">
                            <dt className="text-step-1 font-semibold text-ink">Price</dt>
                            <dd className="font-serif text-step-3 font-bold tabular-nums text-ink">{creditWord(credits)}</dd>
                        </div>
                        {own !== null ? (
                            <div className="flex flex-wrap justify-between gap-x-4 text-step--1 text-ink-soft">
                                <dt>You can spend</dt>
                                <dd className="tabular-nums">{creditWord(Math.max(0, own))}</dd>
                            </div>
                        ) : null}
                    </dl>
                </Card>
                {error ? <Callout tone="pen" title="Not bought">{error}</Callout> : null}
                {done ? (
                    <>
                        <Callout tone="positive" title="Bought">It is in your account now.</Callout>
                        <ButtonLink href="/dashboard">Go to dashboard</ButtonLink>
                    </>
                ) : short ? (
                    <>
                        <Callout tone="caution" title="Not enough credits">Free trial credits cannot be used for bundles.</Callout>
                        <ButtonLink href="/wallet">Get credits</ButtonLink>
                    </>
                ) : (
                    <Button size="lg" loading={busy} loadingLabel="Buying" onClick={buy}>
                        Buy for {creditWord(credits)}
                    </Button>
                )}
                <p className="text-step--1 text-ink-soft">
                    <Link href="/refunds" className="v2-focus underline">Refund policy</Link>
                </p>
            </div>
        </Sheet>
    );
};

export default CreditCheckout;
