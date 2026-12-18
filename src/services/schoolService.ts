import apiClient from '@/utils/apiClient';
import {
  SchoolClassDto,
  SchoolClassCreate,
  SchoolEnrolmentDto,
  SchoolInviteDto,
  SchoolTeacherDto,
  EnrolmentStatus, DirectEnrolResult, SentInvitation } from '@/types/school';

/** B1: the school's teachers (for assignment pickers). */
export const schoolTeacherService = {
  list: async (): Promise<SchoolTeacherDto[]> =>
    (await apiClient.get<SchoolTeacherDto[]>('/api/school/teachers')).data,
  /** SCHOOL_ADMIN only: takes a teacher out of the school. */
  remove: async (teacherId: number): Promise<void> => {
    await apiClient.delete(`/api/school/teachers/${teacherId}`);
  },
};

/** B1: SCHOOL_ADMIN / TEACHER operations against /api/school/*. */
export const schoolClassService = {
  list: async (): Promise<SchoolClassDto[]> =>
    (await apiClient.get<SchoolClassDto[]>('/api/school/classes')).data,

  get: async (id: number): Promise<SchoolClassDto> =>
    (await apiClient.get<SchoolClassDto>(`/api/school/classes/${id}`)).data,

  create: async (body: SchoolClassCreate): Promise<SchoolClassDto> =>
    (await apiClient.post<SchoolClassDto>('/api/school/classes', body)).data,

  /** Replaces the join code; the old one stops working. */
  newCode: async (classId: number): Promise<SchoolClassDto> =>
    (await apiClient.post<SchoolClassDto>(`/api/school/classes/${classId}/new-code`)).data,

  assignTeacher: async (classId: number, teacherId: number): Promise<SchoolClassDto> =>
    (await apiClient.post<SchoolClassDto>(`/api/school/classes/${classId}/teachers/${teacherId}`)).data,

  removeTeacher: async (classId: number, teacherId: number): Promise<SchoolClassDto> =>
    (await apiClient.delete<SchoolClassDto>(`/api/school/classes/${classId}/teachers/${teacherId}`)).data,
};

/** B1: enrolment review (pending join requests + direct enrol). */
export const enrolmentReviewService = {
  list: async (classId: number, status?: EnrolmentStatus): Promise<SchoolEnrolmentDto[]> =>
    (await apiClient.get<SchoolEnrolmentDto[]>(`/api/school/classes/${classId}/enrolments`, {
      params: status ? { status } : {},
    })).data,

  accept: async (classId: number, enrolmentId: number): Promise<SchoolEnrolmentDto> =>
    (await apiClient.post<SchoolEnrolmentDto>(`/api/school/classes/${classId}/enrolments/${enrolmentId}/accept`)).data,

  reject: async (classId: number, enrolmentId: number): Promise<SchoolEnrolmentDto> =>
    (await apiClient.post<SchoolEnrolmentDto>(`/api/school/classes/${classId}/enrolments/${enrolmentId}/reject`)).data,

  directEnrol: async (classId: number, email: string): Promise<DirectEnrolResult> =>
    (await apiClient.post<DirectEnrolResult>(`/api/school/classes/${classId}/enrolments/direct`, { email })).data,

  invitations: async (classId: number): Promise<SentInvitation[]> =>
    (await apiClient.get<SentInvitation[]>(`/api/school/classes/${classId}/enrolments/invitations`)).data,

  cancelInvitation: async (classId: number, invitationId: number): Promise<void> => {
    await apiClient.delete(`/api/school/classes/${classId}/enrolments/invitations/${invitationId}`);
  },
};

export const schoolStudentService = {
  /** SCHOOL_ADMIN only. */
  remove: async (studentId: number): Promise<void> => {
    await apiClient.delete(`/api/school/students/${studentId}`);
  },
};

/** B1: teacher invites (SCHOOL_ADMIN). */
export const schoolInviteService = {
  list: async (): Promise<SchoolInviteDto[]> =>
    (await apiClient.get<SchoolInviteDto[]>('/api/school/invites')).data,

  create: async (email: string): Promise<SchoolInviteDto> =>
    (await apiClient.post<SchoolInviteDto>('/api/school/invites', { email })).data,

  /** A fresh link, emailed; the previous one stops working. */
  resend: async (id: number): Promise<SchoolInviteDto> =>
    (await apiClient.post<SchoolInviteDto>(`/api/school/invites/${id}/resend`)).data,

  revoke: async (id: number): Promise<void> => {
    await apiClient.delete(`/api/school/invites/${id}`);
  },
};
