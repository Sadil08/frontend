import apiClient from '@/utils/apiClient';
import { request } from './apiErrors';

export interface Published {
  catalogPaperId: number;
  questions: number;
  withOfficialAnswer: number;
  totalMarks: number;
}

export const adminImportService = {
  /** Turns a paper the admin has uploaded and read into a catalog paper, optionally put in a bundle. */
  publish: (paperId: string, body: { bundleId?: number; title?: string }) =>
    request<Published>(() => apiClient.post(`/api/admin/import/papers/${paperId}/publish`, body, { timeout: 200_000 })),
};
