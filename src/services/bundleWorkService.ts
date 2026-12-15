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

export const bundleWorkService = {
  /** Every paper of a bundle the student owns, with attempts used and the open copy. */
  list: (bundleId: number) => request<BundleWorkPaper[]>(() => apiClient.get(`/api/bundles/${bundleId}/work`)),
  /** Opens the unfinished copy, or makes a new one when an attempt is left. */
  start: (bundleId: number, paperId: number) =>
    request<{ id: number; status: string }>(() => apiClient.post(`/api/bundles/${bundleId}/papers/${paperId}/work`)),
};
