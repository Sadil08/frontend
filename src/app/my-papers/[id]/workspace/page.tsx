'use client';

import { useParams } from 'next/navigation';
import ProtectedRoute from '@/components/ProtectedRoute';
import WorkspaceView from '@/components/workspace/WorkspaceView';

export default function WorkspacePage() {
  const { id } = useParams<{ id: string }>();
  return (
    <ProtectedRoute allowedRoles={['STUDENT', 'SCHOOL_STUDENT']}>
      <WorkspaceView paperId={id} />
    </ProtectedRoute>
  );
}
