import apiClient from '@/utils/apiClient';
import {
  Answer,
  CreateMyPaperRequest,
  MyPaperDetail,
  MyPaperSummary,
  PaperQuestion,
  SaveAnswerRequest,
  SchemeSource,
  Workspace,
} from '@/types/marking';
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
  getWorkspace: (id: string) => request<Workspace>(() => apiClient.get(`/api/my-papers/${id}/workspace`)),
  /** 409 (stale baseVersion) surfaces as ConflictError. First save uses baseVersion 0. */
  saveAnswer: (id: string, questionId: string, body: SaveAnswerRequest) =>
    request<Answer>(() => apiClient.put(`/api/my-papers/${id}/answers/${questionId}`, body)),
  /** 202 {jobId}; 402 NoCreditError; 409 ConflictError; 400 ValidationError. */
  mark: (id: string, schemeSource: SchemeSource) =>
    request<{ jobId: string }>(() => apiClient.post(`/api/my-papers/${id}/mark`, { schemeSource })),
};
