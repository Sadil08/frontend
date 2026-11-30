"use client";

import React from 'react';
import { useRouter } from 'next/navigation';
import { Button, Result } from 'antd';
import ProtectedRoute from '@/components/ProtectedRoute';

export default function PaymentCancelledPage() {
    const router = useRouter();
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
