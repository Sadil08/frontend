'use client';

import { useParams } from 'next/navigation';
import { PaperEditorScreen } from '@/ui/admin/paperEditor';

export default function Page() {
  return <PaperEditorScreen paperId={Number(useParams()?.id)} />;
}
