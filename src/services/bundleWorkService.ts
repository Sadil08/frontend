import apiClient from '@/utils/apiClient';
import { request } from './apiErrors';

/** The student's own open copy of a bundle paper, if any. */
export interface BundleWorkCurrent {
  myPaperId: number;
  status: 'READY' | 'MARKING' | 'MARKED' | 'FAILED' | string;
  latestJobId: string | null;
}

export interface BundleWorkAttempt {
  myPaperId: number;
  jobId: string;
  awarded: number;
  available: number;
}

export interface BundleWorkPaper {
  paperId: number;
  name: string;
  totalMarks: number | null;
  attemptsUsed: number;
  maxAttempts: number;
  current: BundleWorkCurrent | null;
  /** Marked attempts, oldest first. */
  marked: BundleWorkAttempt[];
}

/** A page of a bundle's papers. */
export interface BundleWorkPage {
  items: BundleWorkPaper[];
  total: number;
  page: number;
  size: number;
}

/** A bought bundle, or a custom bundle the student made and paid for. */
export type BundleKind = 'bundle' | 'custom';
const root = (kind: BundleKind) => (kind === 'custom' ? '/api/custom-bundles' : '/api/bundles');

export const bundleWorkService = {
  /** One page of the papers of a bundle the student owns, with attempts used and the open copy; q filters by name. */
  list: (bundleId: number, opts: { q?: string; page?: number; size?: number } = {}, kind: BundleKind = 'bundle') =>
    request<BundleWorkPage>(() => apiClient.get(`${root(kind)}/${bundleId}/work`, { params: { q: opts.q ?? '', page: opts.page ?? 0, size: opts.size ?? 12 } })),
  /** Opens the unfinished copy, or makes a new one when an attempt is left. */
  start: (bundleId: number, paperId: number, kind: BundleKind = 'bundle') =>
    request<{ id: number; status: string }>(() => apiClient.post(`${root(kind)}/${bundleId}/papers/${paperId}/work`)),
};
