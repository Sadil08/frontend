import apiClient from '@/utils/apiClient';
import { request } from './apiErrors';

export interface FigureItem {
  number: string;
  parts: string[];
  imageUrl: string | null;
  page: number | null;
  /** "top,left,bottom,right" on a 0 to 1000 scale of the page. */
  box: string | null;
  showsFigure: boolean;
  answerIsDrawing: boolean;
  /** The original pages are still stored, so it can be cut again. */
  canRecrop: boolean;
}

export interface Box {
  page: number;
  top: number;
  left: number;
  bottom: number;
  right: number;
}

export interface PreviewQuestion {
  id: number;
  number: string;
  partLabel: string;
  label: string;
  text: string;
  maxMarks: number | null;
  hasDiagram: boolean;
  imageUrl: string | null;
  stem: string | null;
  partText: string | null;
  showsFigure: boolean | null;
  answerIsDrawing: boolean | null;
}

export interface PaperPreview {
  paperId: number;
  name: string;
  totalMarks: number | null;
  questions: PreviewQuestion[];
}

export const adminFigureService = {
  /** The paper in the order and shape a student's workspace shows it. */
  preview: (paperId: number) => request<PaperPreview>(() => apiClient.get(`/api/admin/catalog-papers/${paperId}/preview`)),
  /** Put a picture made by hand on a question (no AI). */
  upload: (paperId: number, number: string, file: File) => {
    const form = new FormData();
    form.append('file', file);
    return request<FigureItem>(() => apiClient.post(`/api/admin/catalog-papers/${paperId}/figures/${encodeURIComponent(number)}/image`, form));
  },
  list: (paperId: number) => request<FigureItem[]>(() => apiClient.get(`/api/admin/catalog-papers/${paperId}/figures`)),
  recrop: (paperId: number, number: string, box: Box) =>
    request<FigureItem>(() => apiClient.put(`/api/admin/catalog-papers/${paperId}/figures/${encodeURIComponent(number)}`, box)),
  remove: (paperId: number, number: string) =>
    request<FigureItem>(() => apiClient.delete(`/api/admin/catalog-papers/${paperId}/figures/${encodeURIComponent(number)}`)),
};

/** "10,20,300,400" to numbers, or null when it is not four numbers. */
export function parseBox(box: string | null): [number, number, number, number] | null {
  if (!box) return null;
  const n = box.split(',').map((x) => Number(x.trim()));
  return n.length === 4 && n.every((x) => Number.isFinite(x)) ? (n as [number, number, number, number]) : null;
}

/** What is wrong with a box, in words, or null when it can be sent. Same rules as the server. */
export function boxProblem(b: Box): string | null {
  if (![b.page, b.top, b.left, b.bottom, b.right].every((x) => Number.isInteger(x))) return 'Use whole numbers';
  if (b.page < 1) return 'Page starts at 1';
  if (b.top < 0 || b.left < 0 || b.bottom > 1000 || b.right > 1000) return 'The box must be inside the page (0 to 1000)';
  if (b.bottom - b.top < 20 || b.right - b.left < 20) return 'The box is too small (at least 20 wide and high)';
  return null;
}
