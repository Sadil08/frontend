'use client';

import { useParams } from 'next/navigation';
import ProtectedRoute from '@/components/ProtectedRoute';
import JobView from '@/components/jobs/JobView';
import JobViewV2 from '@/components/jobs/v2/JobViewV2';
import { useV2Switch } from '@/components/v2student/useV2';
import { ui } from '@/components/mypapers/ui';

export default function JobPage() {
  const { id } = useParams<{ id: string }>();
  const mode = useV2Switch();
  return (
    <ProtectedRoute allowedRoles={['STUDENT', 'SCHOOL_STUDENT']}>
      {mode === 'pending' ? null : mode === 'v2' ? (
        <JobViewV2 jobId={id} />
      ) : (
        <div className={ui.page}>
          <JobView jobId={id} />
        </div>
      )}
    </ProtectedRoute>
  );
}
