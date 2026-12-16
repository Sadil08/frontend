'use client';

import { useParams } from 'next/navigation';
import { BundleStatsScreen } from '@/ui/admin/bundles';

export default function Page() {
  return <BundleStatsScreen bundleId={Number(useParams()?.id)} />;
}
