/** Client for /api/admin/ai-credits: the margin on AI charges, giving AI credits, and taking them back. ADMIN only. */
import apiClient from '@/utils/apiClient';
import { mapOpsError } from './adminOpsService';

export interface MarginChange {
  marginPercent: number;
  changedBy: number;
  changedAt: string;
}
export interface AiSpendStatus {
  todayMicros: number;
  dailyLimitMicros: number;
  monthMicros: number;
  monthlyLimitMicros: number;
}
export interface AiCreditSettings {
  marginPercent: number;
  feePercent: number;
  creditValueMicros: number;
  history: MarginChange[];
  spend: AiSpendStatus;
  /** the owner's switch over every AI call */
  aiEnabled: boolean;
}
export interface Adjustment {
  email: string;
  credits: number;
  reason: string;
}

const BASE = '/api/admin/ai-credits';
const quiet = { silent: true } as const;

async function call<T>(fn: () => Promise<{ data: T }>): Promise<T> {
  try {
    return (await fn()).data;
  } catch (e) {
    throw mapOpsError(e);
  }
}

/** A fresh requestId per submit: a repeated click of the same form is harmless on the server. */
export const newRequestId = (): string => crypto.randomUUID();

export const adminAiCreditsService = {
  settings: () => call(() => apiClient.get<AiCreditSettings>(BASE, quiet)),
  setEnabled: (enabled: boolean) => call(() => apiClient.put<AiCreditSettings>(`${BASE}/switch`, { enabled }, quiet)),
  setMargin: (marginPercent: number) => call(() => apiClient.put<AiCreditSettings>(`${BASE}/margin`, { marginPercent }, quiet)),
  grant: (a: Adjustment, requestId: string) =>
    call(() => apiClient.post<{ added: boolean; balance: number }>(`${BASE}/grant`, { ...a, requestId }, quiet)),
  refund: (a: Adjustment, requestId: string) =>
    call(() => apiClient.post<{ taken: boolean; balance: number }>(`${BASE}/refund`, { ...a, requestId }, quiet)),
};
