import apiClient from '@/utils/apiClient';
import { request } from './apiErrors';

export type Trend = 'UP' | 'DOWN' | 'SAME' | 'NEW' | 'MISSED';

export interface ReportAttempt {
  n: number;
  paperId: number;
  jobId: string;
  createdAt: string;
  awarded: number;
  available: number;
  percent: number;
}
export interface ReportQuestion {
  label: string;
  max: number;
  /** One per attempt, oldest first; null where that attempt did not have the question. */
  marks: (number | null)[];
  trend: Trend;
}
export interface ReportTopic {
  topic: string;
  awarded: number;
  available: number;
  percent: number;
  previousPercent: number | null;
  trend: Trend;
}
export interface AttemptReport {
  paperName: string;
  attempts: ReportAttempt[];
  questions: ReportQuestion[];
  topics: ReportTopic[];
  weakest: string[];
  summary: string;
}
export interface TopicTotal {
  topic: string;
  awarded: number;
  available: number;
  percent: number;
  papers: number;
}

export const reportService = {
  forPaper: (paperId: string | number) => request<AttemptReport>(() => apiClient.get(`/api/my-papers/${paperId}/report`, { silent: true })),
  topics: () => request<TopicTotal[]>(() => apiClient.get('/api/my-reports/topics', { silent: true })),
};
