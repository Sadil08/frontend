"use client";

import React, { useState } from 'react';
import { useCart } from '@/context/CartContext';
import PayHereCheckout from '@/components/PayHereCheckout';
import StudentPage from '@/components/v2student/legacy/StudentPage';
import { Empty, PageHead, money } from '@/components/v2student/legacy/kit';
import { Button, Card } from '@/ui/v2';

/** Cart: reachable by URL (and from "Add to cart"), not in the main navigation. Card payment only. */
function CartContent() {
    const { items, removeFromCart, total } = useCart();
    const [showPayment, setShowPayment] = useState(false);

    // WALLET_DISABLED: Wallet balance fetching removed.
    // When re-enabling wallet, restore the useEffect here to fetch wallet balance.

    if (items.length === 0) {
        return (
            <>
                <PageHead title="Your cart" />
                <Empty title="Your cart is empty" href="/bundles" action="Browse bundles">
                    You have not added any bundles yet.
                </Empty>
            </>
        );
    }

    return (
        <>
            <PageHead title="Your cart" lead={`${items.length} ${items.length === 1 ? 'bundle' : 'bundles'}`} />
            <div className="v2s-two-col">
                <ul aria-label="Cart items" className="flex min-w-0 flex-col gap-3">
                    {items.map((item) => (
                        <li key={item.id}>
                            <Card className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
                                <div className="min-w-0 flex-1 basis-56">
                                    <h2 className="font-serif text-step-1 font-bold text-ink [overflow-wrap:anywhere]">{item.name}</h2>
                                    <p className="line-clamp-2 text-step-0 text-ink-soft [overflow-wrap:anywhere]">{item.description}</p>
                                </div>
                                <p className="font-serif text-step-2 font-bold tabular-nums text-ink">{money(item.price)}</p>
                                <Button variant="danger" onClick={() => removeFromCart(item.id)} aria-label={`Remove ${item.name} from cart`}>Remove</Button>
                            </Card>
                        </li>
                    ))}
                </ul>

                <aside aria-labelledby="summary-h" className="v2s-two-col-aside">
                    <Card className="flex flex-col gap-4 p-5">
                        <h2 id="summary-h" className="font-serif text-step-2 font-bold text-ink">Order summary</h2>
                        <dl className="flex flex-col gap-2">
                            <div className="flex justify-between gap-4 text-step-0 text-ink-soft">
                                <dt>Subtotal ({items.length} {items.length === 1 ? 'item' : 'items'})</dt>
                                <dd className="font-semibold tabular-nums text-ink">{money(total)}</dd>
                            </div>
                            <div className="flex items-baseline justify-between gap-4 border-t border-line pt-3">
                                <dt className="text-step-1 font-semibold text-ink">Total</dt>
                                <dd className="font-serif text-step-3 font-bold tabular-nums text-ink">{money(total)}</dd>
                            </div>
                        </dl>
                        {/* WALLET_DISABLED: wallet balance and "Pay with Wallet" removed; card payment only. */}
                        <Button size="lg" onClick={() => setShowPayment(true)}>Pay with card</Button>
                        <p className="text-step--1 text-ink-soft">Secure checkout powered by PayHere. No card details are entered here.</p>
                    </Card>
                </aside>
            </div>

            <PayHereCheckout
                visible={showPayment}
                amount={total}
                description={`${items.length} bundle${items.length !== 1 ? 's' : ''} purchase`}
                order={{ kind: 'CART' }}
                onClose={() => setShowPayment(false)}
            />
        </>
    );
}

export default function CartPage() {
    return (
        <StudentPage>
            <CartContent />
        </StudentPage>
    );
}
