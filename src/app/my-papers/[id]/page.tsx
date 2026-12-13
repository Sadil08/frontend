'use client';

import { Suspense } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import FlowGate from '@/components/v2/FlowGate';
import PaperDetailV2 from '@/components/v2/flow/PaperDetailV2';
import ProtectedRoute from '@/components/ProtectedRoute';
import PaperDetailView from '@/components/mypapers/PaperDetailView';
import { ui } from '@/components/mypapers/ui';

function Detail() {
  const { id } = useParams<{ id: string }>();
  const step = useSearchParams().get('step');
  return <PaperDetailView id={id} step={step} />;
}

function DetailV2() {
  const { id } = useParams<{ id: string }>();
  const step = useSearchParams().get('step');
  return <PaperDetailV2 id={id} step={step} />;
}

function LegacyMyPaperPage() {
  return (
    <ProtectedRoute allowedRoles={['STUDENT', 'SCHOOL_STUDENT']}>
      <div className={ui.page}>
        <Suspense fallback={null}><Detail /></Suspense>
      </div>
    </ProtectedRoute>
  );
}

export default function MyPaperPage() {
  return (
    <FlowGate
      v2={<Suspense fallback={null}><DetailV2 /></Suspense>}
      legacy={<LegacyMyPaperPage />}
    />
  );
}
