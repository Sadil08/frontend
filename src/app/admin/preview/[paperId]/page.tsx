'use client';

import { useParams } from 'next/navigation';
import StudentPreview from '@/ui/admin/StudentPreview';

export default function PreviewPage() {
  const { paperId } = useParams<{ paperId: string }>();
  return <StudentPreview paperId={Number(paperId)} />;
}
