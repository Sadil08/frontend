import apiClient from '@/utils/apiClient';

export type PaymentOrderRequest =
    | { kind: 'CART' }
    | { kind: 'CUSTOM_BUNDLE'; customBundleId: number }
    | { kind: 'EXTRA_ATTEMPTS'; paperId: number; bundleId: number; attemptsCount: number };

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
    /**
     * Ask the server for an order (it computes the price) and send the browser to PayHere by
     * submitting the signed form it returns. The page navigates away; nothing is granted here —
     * access is granted when PayHere notifies the server.
     */
    startCheckout: async (request: PaymentOrderRequest): Promise<void> => {
        const { data } = await apiClient.post<CheckoutResponse>('/api/payments/orders', request);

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
