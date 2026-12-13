"use client";

import React from 'react';
import { useRouter } from 'next/navigation';
import { Button, Result } from 'antd';
import ProtectedRoute from '@/components/ProtectedRoute';
import { PaymentStatusV2 } from '@/components/credits/v2/CreditsV2';
import { useV2Switch } from '@/components/v2student/useV2';

export default function PaymentCancelledPage() {
    const router = useRouter();
    const mode = useV2Switch();
    if (mode === 'pending') return null;
    if (mode === 'v2') {
        return (
            <ProtectedRoute allowedRoles={['STUDENT', 'SCHOOL_STUDENT']}>
                <PaymentStatusV2 view="cancelled" />
            </ProtectedRoute>
        );
    }
    return (
        <ProtectedRoute allowedRoles={['STUDENT', 'SCHOOL_STUDENT']}>
            <Result
                status="warning"
                title="Payment cancelled"
                subTitle="No payment was taken."
                extra={<Button type="primary" onClick={() => router.push('/cart')}>Back to cart</Button>}
            />
        </ProtectedRoute>
    );
}
