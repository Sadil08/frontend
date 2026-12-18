import apiClient from '@/utils/apiClient';

/** What credits can buy. The server works out the price. */
export type PurchaseRequest =
    | { kind: 'CART' }
    | { kind: 'CUSTOM_BUNDLE'; customBundleId: number }
    | { kind: 'EXTRA_ATTEMPTS'; paperId: number; bundleId: number; attemptsCount: number };

export interface PurchaseResult {
    creditsSpent: number;
    balance: number;
}

interface CheckoutResponse {
    orderId: string;
    checkoutUrl: string;
    amount: number;
    currency: string;
    fields: Record<string, string>;
}

export interface OrderStatus {
    orderId: string;
    status: 'PENDING' | 'PAID' | 'FAILED' | 'CANCELLED' | 'CHARGEDBACK';
    kind: string;
    amount: number;
    currency: string;
}

export const paymentService = {
    /** Spends credits on bundles or attempts. The same requestId never buys twice. */
    buy: async (request: PurchaseRequest, requestId: string): Promise<PurchaseResult> => {
        const { data } = await apiClient.post<PurchaseResult>('/api/payments/purchases', { ...request, requestId }, { silent: true });
        return data;
    },

    /**
     * Buys a credit pack with money: ask the server for an order (it computes the price) and send the browser to
     * PayHere by submitting the signed form it returns. The page navigates away; nothing is granted here —
     * credits are added when PayHere notifies the server.
     */
    startCheckout: async (pack: string): Promise<void> => {
        const { data } = await apiClient.post<CheckoutResponse>('/api/payments/orders', { pack }, { silent: true });

        const form = document.createElement('form');
        form.method = 'POST';
        form.action = data.checkoutUrl;
        Object.entries(data.fields).forEach(([name, value]) => {
            const input = document.createElement('input');
            input.type = 'hidden';
            input.name = name;
            input.value = value;
            form.appendChild(input);
        });
        document.body.appendChild(form);
        form.submit();
    },

    getOrder: async (orderId: string): Promise<OrderStatus> => {
        const { data } = await apiClient.get<OrderStatus>(`/api/payments/orders/${encodeURIComponent(orderId)}`);
        return data;
    },
};
