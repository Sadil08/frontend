'use client';

import { useParams } from 'next/navigation';
import ProtectedRoute from '@/components/ProtectedRoute';
import PaperDetailView from '@/components/mypapers/PaperDetailView';
import { ui } from '@/components/mypapers/ui';

export default function MyPaperPage() {
  const { id } = useParams<{ id: string }>();
  return (
    <ProtectedRoute allowedRoles={['STUDENT', 'SCHOOL_STUDENT']}>
      <div className={ui.page}>
        <PaperDetailView id={id} />
      </div>
    </ProtectedRoute>
  );
}
