import apiClient from '@/utils/apiClient';
import { SchoolEnrolmentDto } from '@/types/school';

/** B1.6: student self-join by class code (creates a PENDING request — BT-9). */
export const enrolmentService = {
  join: async (classCode: string): Promise<SchoolEnrolmentDto> =>
    (await apiClient.post<SchoolEnrolmentDto>('/api/enrolments/join', { classCode })).data,

  /** The caller's own enrolments (incl. PENDING) with class names — for the student dashboard. */
  mine: async (): Promise<SchoolEnrolmentDto[]> =>
    (await apiClient.get<SchoolEnrolmentDto[]>('/api/enrolments/mine')).data,
};
