"use client";

import React from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import { PaymentStatusV2 } from '@/components/credits/v2/CreditsV2';

/** Always the new look: the old antd result page is gone. */
export default function PaymentCancelledPage() {
    return (
        <ProtectedRoute allowedRoles={['STUDENT', 'SCHOOL_STUDENT']}>
            <PaymentStatusV2 view="cancelled" />
        </ProtectedRoute>
    );
}
