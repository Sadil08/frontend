/** School-tier domain types (mirror the backend DTOs). */

export interface SchoolClassDto {
  id: number;
  schoolId: number;
  teacherId: number | null;
  teacherIds: number[];
  name: string;
  subject?: string;
  yearGroup?: string;
  classCode: string;
}

export interface SchoolClassCreate {
  name: string;
  subject?: string;
  yearGroup?: string;
  teacherId?: number | null;
}

export type EnrolmentStatus = 'PENDING' | 'ACTIVE' | 'REJECTED' | 'REMOVED';

export interface SchoolEnrolmentDto {
  id: number;
  classId: number;
  studentId: number;
  studentName?: string;
  studentEmail?: string;
  status: EnrolmentStatus;
}

export interface SchoolInviteDto {
  id: number;
  email: string;
  role: string;
  status: string;
  token: string;
  expiresAt: string;
}
