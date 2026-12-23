/** Client for GET /api/admin/money: AI revenue, cost and margin. ADMIN only. All money is millionths of a dollar. */
import apiClient from '@/utils/apiClient';
import { mapOpsError } from './adminOpsService';

export interface MoneyTotals {
  creditsSpent: number;
  revenueMicros: number;
  aiCostMicros: number;
  feesMicros: number;
  profitMicros: number;
  /** null when no AI was used (nothing to compare with) */
  marginPercent: number | null;
}
export interface MoneyAction {
  name: string;
  uses: number;
  creditsCharged: number;
  revenueMicros: number;
  costMicros: number;
  profitMicros: number;
  marginPercent: number | null;
}
export interface MoneyDay {
  day: string;
  revenueMicros: number;
  costMicros: number;
  profitMicros: number;
}
export interface MoneyStudent {
  userId: number;
  creditsSpent: number;
  costMicros: number;
}
export interface MoneySales {
  currency: string;
  orders: number;
  amount: number;
}
export interface MoneyReport {
  days: number;
  creditValueMicros: number;
  feePercent: number;
  targetMarginPercent: number;
  totals: MoneyTotals;
  actions: MoneyAction[];
  byDay: MoneyDay[];
  topStudents: MoneyStudent[];
  sales: MoneySales[];
  notes: string[];
}

export const adminMoneyService = {
  report: async (days: number): Promise<MoneyReport> => {
    try {
      return (await apiClient.get<MoneyReport>(`/api/admin/money?days=${days}`, { silent: true })).data;
    } catch (e) {
      throw mapOpsError(e);
    }
  },
};
