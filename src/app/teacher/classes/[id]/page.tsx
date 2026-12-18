"use client";

import { useParams } from 'next/navigation';
import ClassManager from '@/components/school/ClassManager';

export default function TeacherClassDetailPage() {
  const params = useParams();
  const classId = Number(params?.id);
  // Teachers manage enrolments but not the teacher roster (SCHOOL_ADMIN only).
  return <ClassManager classId={classId} canManageTeachers={false} />;
}
