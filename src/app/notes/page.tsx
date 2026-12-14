import type { Metadata } from 'next';
import NotesList from '@/components/notes/NotesList';
import StudentShell from '@/components/v2/StudentShell';

export const metadata: Metadata = { title: 'My notes', robots: { index: false, follow: false } };

export default function NotesPage() {
  return (
    <StudentShell>
      <NotesList />
    </StudentShell>
  );
}
