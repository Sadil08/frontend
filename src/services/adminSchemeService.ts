import apiClient from '@/utils/apiClient';
import { request } from './apiErrors';

export interface SchemeItem {
  questionId: number;
  label: string;
  text: string;
  marks: number | null;
  /** The official answer as the admin entered or imported it. */
  official: string;
  /** The mark-scheme lines students are marked against; null until the first student marks, or after the answer changed. */
  lines: string[] | null;
}

export const adminSchemeService = {
  list: (paperId: number) => request<SchemeItem[]>(() => apiClient.get(`/api/admin/catalog-papers/${paperId}/scheme`)),
  save: (paperId: number, questionId: number, lines: string[]) =>
    request<SchemeItem>(() => apiClient.put(`/api/admin/catalog-papers/${paperId}/scheme/${questionId}`, { lines })),
};

/** Marks the lines add up to: "M1 method", "A2 answer", "B1 ...". Lines without a code count for nothing. */
export function linesMarks(lines: string[]): number {
  return lines.reduce((sum, l) => {
    const m = /^\s*(?:SC|M|A|B|E|D|R)(\d+)\b/i.exec(l);
    return sum + (m ? Number(m[1]) : 0);
  }, 0);
}
