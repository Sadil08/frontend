'use client';

import { useParams } from 'next/navigation';
import FlowGate from '@/components/v2/FlowGate';
import JobViewV2 from '@/components/v2/flow/JobViewV2';
import ProtectedRoute from '@/components/ProtectedRoute';
import JobView from '@/components/jobs/JobView';
import JobViewV2 from '@/components/jobs/v2/JobViewV2';
import { useV2Switch } from '@/components/v2student/useV2';
import { ui } from '@/components/mypapers/ui';

function LegacyJobPage() {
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

function JobPageV2() {
  const { id } = useParams<{ id: string }>();
  return <JobViewV2 jobId={id} />;
}

export default function JobPage() {
  return <FlowGate v2={<JobPageV2 />} legacy={<LegacyJobPage />} />;
}
