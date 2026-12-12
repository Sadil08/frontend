'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import ProtectedRoute from '@/components/ProtectedRoute';
import { ui } from '@/components/mypapers/ui';

// TODO(F2): placeholder so the "Start answering" link resolves. The real answer workspace (T7) replaces this page.
export default function WorkspaceStubPage() {
  const { id } = useParams<{ id: string }>();
  return (
    <ProtectedRoute allowedRoles={['STUDENT', 'SCHOOL_STUDENT']}>
      <div className={ui.page}>
        <h1 className={ui.h1}>Answer workspace</h1>
        <p className={`${ui.muted} mt-t-xs`}>Coming soon.</p>
        <Link href={`/my-papers/${id}`} className={ui.btnLink}>Back to the paper</Link>
      </div>
    </ProtectedRoute>
  );
}
