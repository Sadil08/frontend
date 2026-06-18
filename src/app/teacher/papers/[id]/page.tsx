"use client";
import { useParams } from 'next/navigation';
import PaperDetail from '@/components/school/PaperDetail';
export default function TeacherPaperDetailPage() {
  const params = useParams();
  return <PaperDetail paperId={Number(params?.id)} />;
}
