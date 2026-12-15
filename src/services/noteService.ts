import apiClient from '@/utils/apiClient';
import { request } from './apiErrors';

export type NoteBlock =
  | { id: string; type: 'TEXT'; text: string }
  | { id: string; type: 'INK'; strokesJson: string }
  | { id: string; type: 'IMAGE'; fileId: string; caption: string }
  | { id: string; type: 'QUESTION'; paperId: number; questionId: number; label?: string; text?: string; gone?: boolean };

export interface NoteSummary {
  id: string;
  title: string;
  updatedAt: string;
}

export interface Note extends NoteSummary {
  blocks: NoteBlock[];
  version: number;
}

/** What marking found for one question block of a note. */
export interface NoteResult {
  awarded: number;
  max: number;
  jobId: string;
  reasons: string[];
  feedback: string;
  /** What the student wrote, as confirmed before marking. */
  answer: string;
}

export const noteService = {
  /** Marked result per question block id; blocks without a finished marking are absent. */
  results: (id: string) => request<Record<string, NoteResult>>(() => apiClient.get(`/api/notes/${id}/results`, { silent: true })),
  list: (q?: string) => request<NoteSummary[]>(() => apiClient.get('/api/notes', { params: q ? { q } : {} })),
  get: (id: string) => request<Note>(() => apiClient.get(`/api/notes/${id}`)),
  create: (title: string) => request<Note>(() => apiClient.post('/api/notes', { title, blocks: [] })),
  /** 409 (someone saved since `version`) surfaces as ConflictError. */
  save: (id: string, body: { title: string; blocks: NoteBlock[]; version: number }) =>
    request<Note>(() => apiClient.put(`/api/notes/${id}`, body, { silent: true })),
  remove: async (id: string): Promise<void> => {
    await request(() => apiClient.delete(`/api/notes/${id}`));
  },
};
