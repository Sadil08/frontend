"use client";

import React, { useEffect, useState } from 'react';
import CreditCheckout from '@/components/credits/CreditCheckout';
import { creditWord } from '@/components/credits/v2/creditsModel';
import { pricingService } from '@/services/pricingService';
import { Button, Card, Sheet } from '@/ui/v2';
import { Input } from '@/ui/v2/Input';

interface ExtraAttemptsModalProps {
    visible: boolean;
    onClose: () => void;
    paperId: number;
    bundleId?: number;
    onPurchaseSuccess: () => void;
}

/** Sheet for buying extra attempts for a paper with credits. */
export const ExtraAttemptsModal: React.FC<ExtraAttemptsModalProps> = ({ visible, onClose, paperId, bundleId, onPurchaseSuccess }) => {
    const [quantity, setQuantity] = useState(1);
    const [showPayment, setShowPayment] = useState(false);

    const [each, setEach] = useState<number | null>(null);
    const total = quantity * (each ?? 0);

    useEffect(() => {
        if (!visible) return;
        let gone = false;
        pricingService.list().then(
            (p) => !gone && setEach(p.actions.find((a) => a.code === 'EXTRA_ATTEMPT')?.credits ?? null),
            () => undefined,
        );
        return () => { gone = true; };
    }, [visible]);

    return (
        <>
            <Sheet open={visible && !showPayment} onClose={onClose} title="Purchase extra attempts">
                <div className="flex flex-col gap-4">
                    <p className="text-step-0 text-ink-soft">Each extra attempt gives you another chance to improve your score on this paper.</p>
                    <Input
                        label="Number of attempts"
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={10}
                        value={quantity}
                        onChange={(e) => setQuantity(Math.min(10, Math.max(1, Math.floor(Number(e.target.value)) || 1)))}
                        hint="You can purchase up to 10 extra attempts at a time."
                    />
                    <Card className="bg-surface-sunken">
                        <dl className="flex flex-col gap-2">
                            <div className="flex justify-between gap-4"><dt className="text-ink-soft">Price per attempt</dt><dd className="font-semibold tabular-nums text-ink">{each === null ? '…' : creditWord(each)}</dd></div>
                            <div className="flex justify-between gap-4"><dt className="text-ink-soft">Quantity</dt><dd className="font-semibold tabular-nums text-ink">×{quantity}</dd></div>
                            <div className="flex items-baseline justify-between gap-4 border-t border-line pt-2"><dt className="text-step-1 font-semibold text-ink">Total</dt><dd className="font-serif text-step-3 font-bold tabular-nums text-ink">{each === null ? '…' : creditWord(total)}</dd></div>
                        </dl>
                    </Card>
                    <div className="flex flex-wrap gap-3">
                        <Button variant="secondary" onClick={onClose}>Cancel</Button>
                        <Button disabled={each === null} onClick={() => setShowPayment(true)}>Buy with credits</Button>
                    </div>
                </div>
            </Sheet>

            <CreditCheckout
                visible={showPayment}
                credits={total}
                onBought={onPurchaseSuccess}
                description={`${quantity} extra attempt${quantity > 1 ? 's' : ''} purchase`}
                order={{ kind: 'EXTRA_ATTEMPTS', paperId, bundleId: bundleId as number, attemptsCount: quantity }}
                onClose={() => setShowPayment(false)}
            />
        </>
    );
};
