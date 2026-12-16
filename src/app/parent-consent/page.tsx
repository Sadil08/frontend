'use client';

import { Suspense } from 'react';
import ParentConsent from '@/components/profile/ParentConsent';
import StudentPage from '@/components/v2student/legacy/StudentPage';

export default function ParentConsentPage() {
  return (
    <StudentPage access="any" width="narrow">
      <Suspense fallback={null}>
        <ParentConsent />
      </Suspense>
    </StudentPage>
  );
}
