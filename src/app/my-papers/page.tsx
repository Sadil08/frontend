'use client';

import Link from 'next/link';
import FlowGate from '@/components/v2/FlowGate';
import MyUploadsV2 from '@/components/v2/flow/MyUploadsV2';
import ProtectedRoute from '@/components/ProtectedRoute';
import MyPapersList from '@/components/mypapers/MyPapersList';
import { ui } from '@/components/mypapers/ui';

function LegacyMyPapersPage() {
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

export default function MyPapersPage() {
  return <FlowGate v2={<MyUploadsV2 />} legacy={<LegacyMyPapersPage />} />;
}
