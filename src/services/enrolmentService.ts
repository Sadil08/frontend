import apiClient from '@/utils/apiClient';
import { SchoolEnrolmentDto, SchoolInvitation } from '@/types/school';

/** B1.6: student self-join by class code (creates a PENDING request — BT-9). */
export const enrolmentService = {
  join: async (classCode: string): Promise<SchoolEnrolmentDto> =>
    (await apiClient.post<SchoolEnrolmentDto>('/api/enrolments/join', { classCode }, { silent: true })).data,

  /** The caller's own enrolments (incl. PENDING) with class names — for the student dashboard. */
  mine: async (): Promise<SchoolEnrolmentDto[]> =>
    (await apiClient.get<SchoolEnrolmentDto[]>('/api/enrolments/mine')).data,

  invitations: async (): Promise<SchoolInvitation[]> =>
    (await apiClient.get<SchoolInvitation[]>('/api/enrolments/invitations', { silent: true })).data,
  accept: async (id: number): Promise<void> => {
    await apiClient.post(`/api/enrolments/invitations/${id}/accept`, undefined, { silent: true });
  },
  decline: async (id: number): Promise<void> => {
    await apiClient.post(`/api/enrolments/invitations/${id}/decline`, undefined, { silent: true });
  },
  leaveSchool: async (): Promise<void> => {
    await apiClient.post('/api/enrolments/leave-school');
  },
};
