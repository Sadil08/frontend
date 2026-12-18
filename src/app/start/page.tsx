'use client';

import Link from 'next/link';
import FlowGate from '@/components/v2/FlowGate';
import StartV2 from '@/components/v2/flow/StartV2';
import ProtectedRoute from '@/components/ProtectedRoute';
import CreditBalance from '@/components/mypapers/CreditBalance';
import { ui } from '@/components/mypapers/ui';

function LegacyStartPage() {
  return (
    <ProtectedRoute allowedRoles={['STUDENT', 'SCHOOL_STUDENT']}>
      <div className={ui.page}>
        <h1 className={ui.h1}>What would you like to do?</h1>
        <div className="mt-t-sm"><CreditBalance /></div>
        <div className="mt-t-lg grid gap-t-md sm:grid-cols-2">
          <Link href="/my-papers/new" className={`${ui.card} block hover:border-accent ${'focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus'}`}>
            <h2 className={ui.h2}>Mark my own paper</h2>
            <p className={`${ui.muted} mt-t-2xs`}>Upload a past paper (photos or PDF), answer it, and get it marked with feedback.</p>
            <span className="mt-t-sm inline-block text-accent">Upload a paper &rarr;</span>
          </Link>
          <Link href="/bundles" className={`${ui.card} block hover:border-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus`}>
            <h2 className={ui.h2}>Browse bundles</h2>
            <p className={`${ui.muted} mt-t-2xs`}>Practise with ready-made papers.</p>
            <span className="mt-t-sm inline-block text-accent">See bundles &rarr;</span>
          </Link>
        </div>
        <p className="mt-t-lg"><Link href="/my-papers" className={ui.btnLink}>See my uploaded papers</Link></p>
      </div>
    </ProtectedRoute>
  );
}

export default function StartPage() {
  return <FlowGate v2={<StartV2 />} legacy={<LegacyStartPage />} />;
}
