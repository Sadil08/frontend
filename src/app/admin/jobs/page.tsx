'use client';

import { useEffect, useState } from 'react';
import { JobsScreen } from '@/ui/admin/jobs';
import { V2Only } from '@/ui/admin/AdminV2Frame';

/** Uploads and jobs monitor. `?user=ID` filters by user, `?job=ID` opens that job (links from the dashboard and the ledger). */
export default function AdminJobsPage() {
  const [q, setQ] = useState<{ user?: string; job?: string } | null>(null);
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    setQ({ user: p.get('user') ?? undefined, job: p.get('job') ?? undefined });
  }, []);
  return <V2Only name="Uploads and jobs">{q ? <JobsScreen initialUser={q.user} initialJob={q.job} /> : null}</V2Only>;
}
