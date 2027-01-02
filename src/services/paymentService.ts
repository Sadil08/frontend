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

/** Sends the browser to PayHere by submitting the signed form the server returned. */
function goToPayHere(data: CheckoutResponse): void {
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
}

/** What the holder of a "parent pays" link is asked to pay for. */
export interface PayOffer {
    status: 'OPEN' | 'PAID' | 'EXPIRED';
    student: string;
    pack: string;
    credits: number;
    validMonths: number | null;
    price: number;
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

        goToPayHere(data);
    },

    /** A link a parent can pay this pack through, without an account. */
    parentLink: async (pack: string): Promise<string> => {
        const { data } = await apiClient.post<{ token: string }>('/api/payments/parent-links', { pack }, { silent: true });
        return `${window.location.origin}/pay/${data.token}`;
    },

    payOffer: async (token: string): Promise<PayOffer> => {
        const { data } = await apiClient.get<PayOffer>(`/api/payments/link/${encodeURIComponent(token)}`, { silent: true });
        return data;
    },

    payByLink: async (token: string, email: string): Promise<void> => {
        const { data } = await apiClient.post<CheckoutResponse>(`/api/payments/link/${encodeURIComponent(token)}/order`, { email }, { silent: true });
        goToPayHere(data);
    },

    getOrder: async (orderId: string): Promise<OrderStatus> => {
        const { data } = await apiClient.get<OrderStatus>(`/api/payments/orders/${encodeURIComponent(orderId)}`);
        return data;
    },
};
