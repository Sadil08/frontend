'use client';

import { useParams } from 'next/navigation';
import SchemeEditor from '@/ui/admin/SchemeEditor';

export default function SchemePage() {
  const { paperId } = useParams<{ paperId: string }>();
  return <SchemeEditor paperId={Number(paperId)} />;
}
