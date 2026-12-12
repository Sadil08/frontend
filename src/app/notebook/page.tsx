'use client';

import ProtectedRoute from '@/components/ProtectedRoute';
import NotebookView from '@/components/notebook/NotebookView';
import { ui } from '@/components/mypapers/ui';

export default function NotebookPage() {
  return (
    <ProtectedRoute allowedRoles={['STUDENT', 'SCHOOL_STUDENT']}>
      <div className={ui.page}>
        <NotebookView />
      </div>
    </ProtectedRoute>
  );
}
