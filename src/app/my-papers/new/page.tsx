'use client';

import FlowGate from '@/components/v2/FlowGate';
import NewPaperV2 from '@/components/v2/flow/NewPaperV2';
import ProtectedRoute from '@/components/ProtectedRoute';
import NewPaperForm from '@/components/mypapers/NewPaperForm';
import { ui } from '@/components/mypapers/ui';

function LegacyNewMyPaperPage() {
  return (
    <ProtectedRoute allowedRoles={['STUDENT', 'SCHOOL_STUDENT']}>
      <div className={ui.page}>
        <h1 className={ui.h1}>Upload a paper</h1>
        <p className={`${ui.muted} mt-t-2xs mb-t-lg`}>Your files are private to you.</p>
        <NewPaperForm />
      </div>
    </ProtectedRoute>
  );
}

export default function NewMyPaperPage() {
  return <FlowGate v2={<NewPaperV2 />} legacy={<LegacyNewMyPaperPage />} />;
}
