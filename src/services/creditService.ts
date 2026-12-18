import apiClient from '@/utils/apiClient';
import { Credits } from '@/types/marking';
import { request } from './apiErrors';

export const creditService = {
  getCredits: () => request<Credits>(() => apiClient.get<Credits>('/api/credits')),
};
