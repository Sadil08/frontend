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
export interface FixedCost {
  id?: number | null;
  name: string;
  monthlyMicros: number;
  note?: string | null;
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
  fixedCosts: FixedCost[];
  fixedMonthlyMicros: number;
  fixedForPeriodMicros: number;
  profitAfterFixedMicros: number;
}

export const adminMoneyService = {
  report: async (days: number): Promise<MoneyReport> => {
    try {
      return (await apiClient.get<MoneyReport>(`/api/admin/money?days=${days}`, { silent: true })).data;
    } catch (e) {
      throw mapOpsError(e);
    }
  },
  saveFixedCosts: async (items: FixedCost[]): Promise<FixedCost[]> => {
    try {
      return (await apiClient.put<FixedCost[]>('/api/admin/money/fixed-costs', { items }, { silent: true })).data;
    } catch (e) {
      throw mapOpsError(e);
    }
  },
};
