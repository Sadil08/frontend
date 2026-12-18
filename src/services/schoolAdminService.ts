import apiClient from '@/utils/apiClient';
import { Page } from '@/types';

/** A school as returned by the admin console (BT-1 / SchoolDto). */
export interface SchoolDto {
  id: number;
  name: string;
  country: string;
  contactEmail: string;
  status: string;
  planTier: string;
}

/** Payload to create a school + its first SCHOOL_ADMIN. */
export interface SchoolCreateRequest {
  name: string;
  country: string;
  contactEmail: string;
  adminName: string;
  adminEmail: string;
}

/** B1.9: ADMIN-only school onboarding/listing (maps to /api/admin/schools). */
export const schoolAdminService = {
  list: async (page = 0, size = 20): Promise<Page<SchoolDto>> => {
    const res = await apiClient.get<Page<SchoolDto>>('/api/admin/schools', { params: { page, size } });
    return res.data;
  },

  get: async (id: number): Promise<SchoolDto> => {
    const res = await apiClient.get<SchoolDto>(`/api/admin/schools/${id}`);
    return res.data;
  },

  suspend: async (id: number, reason: string): Promise<SchoolDto> =>
    (await apiClient.post<SchoolDto>(`/api/admin/schools/${id}/suspend`, { reason })).data,

  reactivate: async (id: number, reason: string): Promise<SchoolDto> =>
    (await apiClient.post<SchoolDto>(`/api/admin/schools/${id}/reactivate`, { reason })).data,

  create: async (req: SchoolCreateRequest): Promise<SchoolDto> => {
    const res = await apiClient.post<SchoolDto>('/api/admin/schools', req);
    return res.data;
  },

  /** Resend the set-password OTP to the school's admin(s). */
  resendAdminInvite: async (id: number): Promise<{ emails: string[]; count: number }> => {
    const res = await apiClient.post<{ emails: string[]; count: number }>(`/api/admin/schools/${id}/resend-admin-invite`);
    return res.data;
  },
};
