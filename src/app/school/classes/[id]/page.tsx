"use client";

import { useParams } from 'next/navigation';
import ClassManager from '@/components/school/ClassManager';

export default function SchoolClassDetailPage() {
  const params = useParams();
  const classId = Number(params?.id);
  // SCHOOL_ADMIN may manage the teacher roster.
  return <ClassManager classId={classId} canManageTeachers />;
}
