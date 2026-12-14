import type { Metadata } from 'next';
import NoteEditor from '@/components/notes/NoteEditor';
import StudentShell from '@/components/v2/StudentShell';

export const metadata: Metadata = { title: 'Note', robots: { index: false, follow: false } };

export default async function NotePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <StudentShell>
      <NoteEditor id={id} />
    </StudentShell>
  );
}
