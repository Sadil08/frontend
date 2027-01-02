/** The price list: public to read; an admin changes it. */
import apiClient from '@/utils/apiClient';
import { request } from './apiErrors';

export interface CreditPack {
  code: string;
  label: string;
  price: number;
  currency: string;
  credits: number;
  /** Months the credits last, or null/absent if they never expire. */
  validMonths?: number | null;
}

export interface ActionPrice {
  code: string;
  label: string;
  credits: number;
  maxCredits: number;
}

export interface Prices {
  packs: CreditPack[];
  actions: ActionPrice[];
}

/** A pack's price as shown: "$3.00", or "LKR 990.00". */
export const money = (p: Pick<CreditPack, 'price' | 'currency'>) =>
  p.currency === 'USD' ? `$${p.price.toFixed(2)}` : `${p.currency} ${p.price.toFixed(2)}`;

export const pricingService = {
  list: () => request<Prices>(() => apiClient.get<Prices>('/api/prices', { silent: true })),
  change: (body: { code: string; credits: number; price?: number }) =>
    request<Prices>(() => apiClient.put<Prices>('/api/admin/prices', body)),
};
