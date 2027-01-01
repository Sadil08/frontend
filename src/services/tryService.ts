import apiClient from '@/utils/apiClient';

export interface TryQuestion { id: number; topic: string; text: string; marks: number }
export interface TryPage { enabled: boolean; questions: TryQuestion[] }
export interface TryResult { awarded: number; max: number; lines: string[]; reasons: string[]; evidence: number[]; feedback: string }

const CLOSED: TryPage = { enabled: false, questions: [] };

export const tryService = {
  /** A server without the feature, or one that cannot be reached, is simply "closed". */
  page: (): Promise<TryPage> =>
    apiClient.get<TryPage>('/api/public/try', { silent: true }).then((r) => (r.data?.enabled ? r.data : CLOSED)).catch(() => CLOSED),
  mark: (questionId: number, answer: string): Promise<TryResult> =>
    apiClient.post<TryResult>('/api/public/try/mark', { questionId, answer }, { silent: true, timeout: 90_000 }).then((r) => r.data),
};

/** Counted in Google Analytics only when the visitor has said yes to it; otherwise this does nothing. */
export function countTry(event: 'try_marked' | 'try_signup_click') {
  (window as unknown as { gtag?: (...args: unknown[]) => void }).gtag?.('event', event);
}
