"use client";

import React, { useState } from 'react';
import PayHereCheckout from '@/components/PayHereCheckout';
import { Button, Card, Sheet } from '@/ui/v2';
import { Input } from '@/ui/v2/Input';

interface ExtraAttemptsModalProps {
    visible: boolean;
    onClose: () => void;
    paperId: number;
    bundleId?: number;
    onPurchaseSuccess: () => void;
}

/**
 * Sheet for buying extra attempts for a paper.
 *
 * WALLET_DISABLED: Previously debited wallet directly.
 * Now uses the PayHere payment flow for card-based payments.
 */
export const ExtraAttemptsModal: React.FC<ExtraAttemptsModalProps> = ({ visible, onClose, paperId, bundleId }) => {
    const [quantity, setQuantity] = useState(1);
    const [showPayment, setShowPayment] = useState(false);

    const pricePerAttempt = 5.0;
    const totalPrice = quantity * pricePerAttempt;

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
                            <div className="flex justify-between gap-4"><dt className="text-ink-soft">Price per attempt</dt><dd className="font-semibold tabular-nums text-ink">${pricePerAttempt.toFixed(2)}</dd></div>
                            <div className="flex justify-between gap-4"><dt className="text-ink-soft">Quantity</dt><dd className="font-semibold tabular-nums text-ink">×{quantity}</dd></div>
                            <div className="flex items-baseline justify-between gap-4 border-t border-line pt-2"><dt className="text-step-1 font-semibold text-ink">Total</dt><dd className="font-serif text-step-3 font-bold tabular-nums text-ink">${totalPrice.toFixed(2)}</dd></div>
                        </dl>
                    </Card>
                    <div className="flex flex-wrap gap-3">
                        <Button variant="secondary" onClick={onClose}>Cancel</Button>
                        <Button onClick={() => setShowPayment(true)}>Pay with card</Button>
                    </div>
                </div>
            </Sheet>

            <PayHereCheckout
                visible={showPayment}
                amount={totalPrice}
                description={`${quantity} extra attempt${quantity > 1 ? 's' : ''} purchase`}
                order={{ kind: 'EXTRA_ATTEMPTS', paperId, bundleId: bundleId as number, attemptsCount: quantity }}
                onClose={() => setShowPayment(false)}
            />
        </>
    );
};
