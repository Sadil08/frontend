"use client";

import React, { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import ProtectedRoute from '@/components/ProtectedRoute';
import { useCart } from '@/context/CartContext';
import { paymentService } from '@/services/paymentService';
import { PaymentStatusV2 } from '@/components/credits/v2/CreditsV2';

const POLL_MS = 2000;
const MAX_POLLS = 15;

function ReturnContent() {
    const orderId = useSearchParams().get('order');
    const { clearCart } = useCart();
    const [state, setState] = useState<'checking' | 'paid' | 'failed' | 'slow'>('checking');

    // PayHere sends the browser back before (or after) its server notification, so poll the order
    // until the server reports it PAID. The server is the only source of truth.
    useEffect(() => {
        if (!orderId) {
            setState('failed');
            return;
        }
        let cancelled = false;
        let polls = 0;
        const tick = async () => {
            try {
                const order = await paymentService.getOrder(orderId);
                if (cancelled) return;
                if (order.status === 'PAID') {
                    if (order.kind === 'CART') clearCart();
                    setState('paid');
                    return;
                }
                if (order.status === 'FAILED' || order.status === 'CANCELLED') {
                    setState('failed');
                    return;
                }
            } catch {
                /* keep polling */
            }
            polls += 1;
            if (polls >= MAX_POLLS) {
                if (!cancelled) setState('slow');
                return;
            }
            setTimeout(tick, POLL_MS);
        };
        tick();
        return () => {
            cancelled = true;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [orderId]);

    return <PaymentStatusV2 view={state} />;
}

export default function PaymentReturnPage() {
    return (
        <ProtectedRoute allowedRoles={['STUDENT', 'SCHOOL_STUDENT']}>
            <Suspense fallback={<p role="status" className="v2-app p-6 text-ink-soft">Loading&hellip;</p>}>
                <ReturnContent />
            </Suspense>
        </ProtectedRoute>
    );
}
