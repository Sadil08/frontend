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
import { API_URL } from '@/utils/apiUrl';
import { request } from './apiErrors';

/** fetch keepalive bodies are capped at 64 KB by browsers */
export const KEEPALIVE_MAX_BYTES = 60_000;

/** What marking would cost this student now: the free paper, AI credits, or nothing (a bought bundle paper). */
export interface MarkPrice {
  mode: 'FREE_PAPER' | 'AI_CREDITS' | 'BUNDLE';
  estimateCredits: number;
  holdCredits: number;
  aiBalance: number;
  paperCredits: number;
}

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
    request<Answer>(() => apiClient.put(`/api/my-papers/${id}/answers/${questionId}`, body, { silent: true })),
  /**
   * Fire-and-forget save for pagehide: a keepalive fetch outlives the page, an async upload does not.
   * Returns false when the body is too big for keepalive (the normal flush is all we have then).
   */
  saveAnswerKeepalive: (id: string, questionId: string, body: SaveAnswerRequest): boolean => {
    if (typeof fetch === 'undefined') return false;
    const json = JSON.stringify(body);
    if (json.length > KEEPALIVE_MAX_BYTES) return false;
    const token = typeof localStorage !== 'undefined' ? localStorage.getItem('token') : null;
    void fetch(`${API_URL}/api/my-papers/${id}/answers/${questionId}`, {
      method: 'PUT',
      keepalive: true,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: json,
    }).catch(() => undefined);
    return true;
  },
  /** 202 {jobId}; 402 NoCreditError; 409 ConflictError; 400 ValidationError. */
  markPrice: (id: string) =>
    request<MarkPrice>(() => apiClient.get(`/api/my-papers/${id}/mark-price`)),
  mark: (id: string, schemeSource: SchemeSource, maxCredits?: number) =>
    request<{ jobId: string }>(() => apiClient.post(`/api/my-papers/${id}/mark`, { schemeSource, maxCredits })),
};
