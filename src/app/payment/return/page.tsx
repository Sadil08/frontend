"use client";

import React, { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Button, Result, Spin } from 'antd';
import ProtectedRoute from '@/components/ProtectedRoute';
import { useCart } from '@/context/CartContext';
import { paymentService } from '@/services/paymentService';
import { PaymentStatusV2 } from '@/components/credits/v2/CreditsV2';
import { useV2Switch } from '@/components/v2student/useV2';

const POLL_MS = 2000;
const MAX_POLLS = 15;

function ReturnContent() {
    const router = useRouter();
    const orderId = useSearchParams().get('order');
    const mode = useV2Switch();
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

    if (mode === 'pending') return null;
    if (mode === 'v2') return <PaymentStatusV2 view={state} />;
    if (state === 'checking') {
        return (
            <div className="max-w-xl mx-auto px-4 py-20 text-center">
                <Spin size="large" />
                <p className="mt-4 text-gray-600">Confirming your payment…</p>
            </div>
        );
    }
    if (state === 'paid') {
        return (
            <Result
                status="success"
                title="Payment confirmed"
                subTitle="Your purchase is now available."
                extra={<Button type="primary" onClick={() => router.push('/dashboard')}>Go to dashboard</Button>}
            />
        );
    }
    if (state === 'slow') {
        return (
            <Result
                status="info"
                title="We are still confirming your payment"
                subTitle="This can take a minute. If you were charged, your purchase will appear on your dashboard shortly."
                extra={<Button type="primary" onClick={() => router.push('/dashboard')}>Go to dashboard</Button>}
            />
        );
    }
    return (
        <Result
            status="error"
            title="Payment was not completed"
            subTitle="You have not been charged for this order."
            extra={<Button onClick={() => router.push('/cart')}>Back to cart</Button>}
        />
    );
}

export default function PaymentReturnPage() {
    return (
        <ProtectedRoute allowedRoles={['STUDENT', 'SCHOOL_STUDENT']}>
            <Suspense fallback={<Spin />}>
                <ReturnContent />
            </Suspense>
        </ProtectedRoute>
    );
}
