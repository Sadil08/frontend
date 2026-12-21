import apiClient from '@/utils/apiClient';
import { request } from './apiErrors';
import type { Page } from '@/types';

export interface PaperRow {
  id: number;
  name: string;
  type: string | null;
  subjectId: number | null;
  subjectName: string | null;
  totalMarks: number | null;
}

export interface PaperFilter {
  q: string;
  subjectId: string;
  examTypeId?: string;
  type: string;
  sort: string;
  page: number;
  size?: number;
}

const params = (f: PaperFilter) => ({
  q: f.q.trim(),
  page: f.page,
  size: f.size ?? 10,
  sort: f.sort,
  ...(f.subjectId ? { subjectId: Number(f.subjectId) } : {}),
  ...(f.type ? { type: f.type } : {}),
  ...(f.examTypeId ? { examTypeId: Number(f.examTypeId) } : {}),
});

/** Admin: the papers of one bundle, and the papers that could be added, both paged and filtered on the server. */
export const adminBundlePapersService = {
  members: (bundleId: number, f: PaperFilter) =>
    request<Page<PaperRow>>(() => apiClient.get(`/api/admin/bundles/${bundleId}/papers`, { params: params(f) })),
  candidates: (bundleId: number, f: PaperFilter) =>
    request<Page<PaperRow>>(() => apiClient.get(`/api/admin/bundles/${bundleId}/paper-candidates`, { params: params(f) })),
  add: (bundleId: number, paperIds: number[]) =>
    request<{ added: number }>(() => apiClient.post(`/api/admin/bundles/${bundleId}/papers`, { paperIds })),
  remove: (bundleId: number, paperId: number) =>
    request<void>(() => apiClient.delete(`/api/admin/bundles/${bundleId}/papers/${paperId}`)),
};
