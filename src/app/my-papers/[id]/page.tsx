'use client';

import { Suspense } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import ProtectedRoute from '@/components/ProtectedRoute';
import PaperDetailView from '@/components/mypapers/PaperDetailView';
import { ui } from '@/components/mypapers/ui';

function Detail() {
  const { id } = useParams<{ id: string }>();
  const step = useSearchParams().get('step');
  return <PaperDetailView id={id} step={step} />;
}

export default function MyPaperPage() {
  return (
    <ProtectedRoute allowedRoles={['STUDENT', 'SCHOOL_STUDENT']}>
      <div className={ui.page}>
        <Suspense fallback={null}><Detail /></Suspense>
      </div>
    </ProtectedRoute>
  );
}
