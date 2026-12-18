"use client";

import React from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import CreditsV2 from '@/components/credits/v2/CreditsV2';

/** Credits and how they work. Always the new look: the old "wallet unavailable" page is gone (card payments live in cart and bundles). */
const WalletPage: React.FC = () => (
    <ProtectedRoute allowedRoles={['STUDENT', 'SCHOOL_STUDENT']}>
        <CreditsV2 />
    </ProtectedRoute>
);

export default WalletPage;
