import { Page } from '@/types';

export interface UnwrappedPage<T> {
  items: T[];
  total: number;
  totalPages: number;
  /** 0-indexed current page */
  page: number;
  size: number;
}

/**
 * FE-A3.1: normalise a backend list response into a consistent shape. Tolerates both a Spring
 * `Page<T>` envelope and a bare array (so callers can migrate incrementally as the backend
 * paginates more endpoints).
 */
export function unwrapPage<T>(data: Page<T> | T[] | null | undefined): UnwrappedPage<T> {
  if (Array.isArray(data)) {
    return { items: data, total: data.length, totalPages: 1, page: 0, size: data.length };
  }
  if (!data) {
    return { items: [], total: 0, totalPages: 0, page: 0, size: 0 };
  }
  const items = data.content ?? [];
  return {
    items,
    total: data.totalElements ?? items.length,
    totalPages: data.totalPages ?? 1,
    page: data.number ?? 0,
    size: data.size ?? items.length,
  };
}
