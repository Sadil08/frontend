"use client";

import React, { useState } from 'react';
import { paymentService, PaymentOrderRequest } from '@/services/paymentService';
import { Button, Callout, Card, Sheet } from '@/ui/v2';

interface PayHereCheckoutProps {
    visible: boolean;
    /** Display only. The server computes the real price when the order is created. */
    amount: number;
    description: string;
    order: PaymentOrderRequest;
    onClose: () => void;
}

/**
 * Confirmation step before redirecting to PayHere's hosted checkout. Card details are entered on
 * PayHere's page, never in our app.
 */
const PayHereCheckout: React.FC<PayHereCheckoutProps> = ({ visible, amount, description, order, onClose }) => {
    const [redirecting, setRedirecting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handlePay = async () => {
        setRedirecting(true);
        setError(null);
        try {
            await paymentService.startCheckout(order);
        } catch (e: any) {
            setRedirecting(false);
            setError(e?.response?.data?.error || 'Could not start checkout. Please try again.');
        }
    };

    return (
        <Sheet open={visible} onClose={() => (redirecting ? undefined : onClose())} title="Secure checkout">
            <div className="flex flex-col gap-4">
                <Card className="bg-surface-sunken">
                    <dl className="flex flex-col gap-2">
                        <div className="flex flex-wrap justify-between gap-x-4">
                            <dt className="text-step-0 text-ink-soft">Item</dt>
                            <dd className="font-semibold text-ink [overflow-wrap:anywhere]">{description}</dd>
                        </div>
                        <div className="flex flex-wrap items-baseline justify-between gap-x-4 border-t border-line pt-2">
                            <dt className="text-step-1 font-semibold text-ink">Total</dt>
                            <dd className="font-serif text-step-3 font-bold tabular-nums text-ink">${amount.toFixed(2)} USD</dd>
                        </div>
                    </dl>
                </Card>
                {error ? <Callout tone="pen" title="Checkout did not start">{error}</Callout> : null}
                <Button size="lg" loading={redirecting} loadingLabel="Opening PayHere" onClick={handlePay}>
                    Continue to PayHere
                </Button>
                <p className="text-step--1 text-ink-soft">You will enter your card details on PayHere&apos;s secure page, never here.</p>
            </div>
        </Sheet>
    );
};

export default PayHereCheckout;
