'use client';

import Link from 'next/link';
import ProtectedRoute from '@/components/ProtectedRoute';
import MyPapersList from '@/components/mypapers/MyPapersList';
import { ui } from '@/components/mypapers/ui';

export default function MyPapersPage() {
  return (
    <ProtectedRoute allowedRoles={['STUDENT', 'SCHOOL_STUDENT']}>
      <div className={ui.page}>
        <div className="mb-t-md flex flex-wrap items-center justify-between gap-t-xs">
          <h1 className={ui.h1}>My papers</h1>
          <Link href="/my-papers/new" className={ui.btnPrimary}>Upload a paper</Link>
        </div>
        <MyPapersList />
      </div>
    </ProtectedRoute>
  );
}
