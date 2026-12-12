import apiClient from '@/utils/apiClient';
import { CreateMyPaperRequest, MyPaperDetail, MyPaperSummary, PaperQuestion } from '@/types/marking';
import { request } from './apiErrors';

export const myPaperService = {
  create: (body: CreateMyPaperRequest) =>
    request<{ id: string; status: string }>(() => apiClient.post('/api/my-papers', body)),
  list: () => request<MyPaperSummary[]>(() => apiClient.get('/api/my-papers')),
  get: (id: string) => request<MyPaperDetail>(() => apiClient.get(`/api/my-papers/${id}`)),
  remove: async (id: string): Promise<void> => {
    await request(() => apiClient.delete(`/api/my-papers/${id}`));
  },
  readQuestions: (id: string) =>
    request<{ jobId: string }>(() => apiClient.post(`/api/my-papers/${id}/read-questions`)),
  getQuestions: (id: string) => request<PaperQuestion[]>(() => apiClient.get(`/api/my-papers/${id}/questions`)),
  saveQuestions: (id: string, questions: PaperQuestion[]) =>
    request<PaperQuestion[]>(() => apiClient.put(`/api/my-papers/${id}/questions`, questions)),
};
