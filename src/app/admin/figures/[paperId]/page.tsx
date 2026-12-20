'use client';

import { useParams } from 'next/navigation';
import FigureReview from '@/ui/admin/FigureReview';

export default function FigurePage() {
  const { paperId } = useParams<{ paperId: string }>();
  return <FigureReview paperId={Number(paperId)} />;
}
