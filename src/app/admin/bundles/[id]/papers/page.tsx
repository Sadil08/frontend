'use client';

import { useParams } from 'next/navigation';
import BundlePapers from '@/ui/admin/BundlePapers';

export default function BundlePapersPage() {
  const { id } = useParams<{ id: string }>();
  return <BundlePapers bundleId={Number(id)} />;
}
