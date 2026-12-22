"use client";

import React, { useState } from 'react';
import { useCart } from '@/context/CartContext';
import CreditCheckout from '@/components/credits/CreditCheckout';
import { asCredits, creditWord, isFreePrice, priceWord } from '@/components/credits/v2/creditsModel';
import { bundleService } from '@/services/bundleService';
import { Callout, useToast } from '@/ui/v2';
import StudentPage from '@/components/v2student/legacy/StudentPage';
import { Empty, PageHead } from '@/components/v2student/legacy/kit';
import { Button, Card } from '@/ui/v2';

/** Cart: reachable by URL (and from "Add to cart"), not in the main navigation. Bundles are bought with credits. */
function CartContent() {
    const { items, removeFromCart, clearCart } = useCart();
    const toast = useToast();
    const [showPayment, setShowPayment] = useState(false);
    const [claiming, setClaiming] = useState(false);
    // Free bundles are claimed straight away; only the paid ones go to the credit checkout.
    const freeItems = items.filter((i) => isFreePrice(i.price));
    const paidItems = items.filter((i) => !isFreePrice(i.price));
    const total = paidItems.reduce((sum, i) => sum + (Number(i.price) || 0), 0);

    const claimFree = async () => {
        setClaiming(true);
        try {
            for (const b of freeItems) {
                await bundleService.purchaseBundle(b.id);
                await removeFromCart(b.id);
            }
            toast.push({ tone: 'positive', title: freeItems.length === 1 ? 'Bundle added to your account' : 'Bundles added to your account' });
        } catch {
            toast.push({ tone: 'pen', title: 'Could not add a free bundle. Please try again.' });
        } finally {
            setClaiming(false);
        }
    };
    const checkout = async () => {
        if (freeItems.length > 0) await claimFree();
        if (paidItems.length > 0) setShowPayment(true);
    };

    if (items.length === 0 && !showPayment) {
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
                                <p className="font-serif text-step-2 font-bold tabular-nums text-ink">{priceWord(item.price)}</p>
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
                                <dt>Subtotal ({paidItems.length} paid {paidItems.length === 1 ? 'item' : 'items'})</dt>
                                <dd className="font-semibold tabular-nums text-ink">{creditWord(asCredits(total))}</dd>
                            </div>
                            <div className="flex items-baseline justify-between gap-4 border-t border-line pt-3">
                                <dt className="text-step-1 font-semibold text-ink">Total</dt>
                                <dd className="font-serif text-step-3 font-bold tabular-nums text-ink">{creditWord(asCredits(total))}</dd>
                            </div>
                        </dl>
                        {freeItems.length > 0 && paidItems.length > 0 ? (
                            <Callout tone="info" title="Free bundles are added to your account first, then you pay for the rest." />
                        ) : null}
                        <Button size="lg" loading={claiming} loadingLabel="Adding" onClick={checkout}>
                            {paidItems.length === 0 ? (freeItems.length === 1 ? 'Get it free' : 'Get them free') : 'Buy with credits'}
                        </Button>
                    </Card>
                </aside>
            </div>

            <CreditCheckout
                visible={showPayment}
                credits={asCredits(total)}
                onBought={clearCart}
                description={`${paidItems.length} bundle${paidItems.length !== 1 ? 's' : ''} purchase`}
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
