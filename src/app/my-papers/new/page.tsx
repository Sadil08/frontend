'use client';

import ProtectedRoute from '@/components/ProtectedRoute';
import NewPaperForm from '@/components/mypapers/NewPaperForm';
import { ui } from '@/components/mypapers/ui';

export default function NewMyPaperPage() {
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
