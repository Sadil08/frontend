import apiClient from '@/utils/apiClient';
import { CreateMistakeRequest, Mistake, MistakeTopic } from '@/types/marking';
import { request } from './apiErrors';

export const mistakeService = {
  create: async (body: CreateMistakeRequest): Promise<void> => {
    await request(() => apiClient.post('/api/mistakes', body));
  },
  list: (filter: { subject?: string; topic?: string } = {}) =>
    request<Mistake[]>(() => apiClient.get('/api/mistakes', { params: filter })),
  topics: () => request<MistakeTopic[]>(() => apiClient.get('/api/mistakes/topics')),
  remove: async (id: string): Promise<void> => {
    await request(() => apiClient.delete(`/api/mistakes/${id}`));
  },
};
