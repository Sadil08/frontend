'use client';

import { useParams } from 'next/navigation';
import ProtectedRoute from '@/components/ProtectedRoute';
import JobView from '@/components/jobs/JobView';
import { ui } from '@/components/mypapers/ui';

export default function JobPage() {
  const { id } = useParams<{ id: string }>();
  return (
    <ProtectedRoute allowedRoles={['STUDENT', 'SCHOOL_STUDENT']}>
      <div className={ui.page}>
        <JobView jobId={id} />
      </div>
    </ProtectedRoute>
  );
}
