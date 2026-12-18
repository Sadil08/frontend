'use client';

import ProtectedRoute from '@/components/ProtectedRoute';
import NotebookView from '@/components/notebook/NotebookView';
import NotebookV2 from '@/components/notebook/v2/NotebookV2';
import { useV2Switch } from '@/components/v2student/useV2';
import { ui } from '@/components/mypapers/ui';

export default function NotebookPage() {
  const mode = useV2Switch();
  return (
    <ProtectedRoute allowedRoles={['STUDENT', 'SCHOOL_STUDENT']}>
      {mode === 'pending' ? null : mode === 'v2' ? (
        <NotebookV2 />
      ) : (
        <div className={ui.page}>
          <NotebookView />
        </div>
      )}
    </ProtectedRoute>
  );
}
