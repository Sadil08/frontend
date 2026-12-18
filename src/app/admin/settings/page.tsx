"use client";

import { Callout, Card, Chip, Icon } from '@/ui/v2';

/**
 * WALLET_DISABLED: Referral percentage configuration is disabled.
 *
 * When re-enabling:
 * 1. Replace the "disabled" card with the referral settings form
 * 2. Fetch /api/wallet/referral-percentage on mount
 * 3. Save with POST /api/wallet/referral-percentage
 */
export default function AdminSettingsPage() {
    return (
        <>
            <div>
                <p className="text-step--1 font-semibold uppercase tracking-wide text-ink-soft">System</p>
                <h1 className="font-serif text-step-3 font-semibold">Application settings</h1>
                <p className="mt-1 text-ink-soft">Configure global parameters.</p>
            </div>

            {/* WALLET_DISABLED: Referral system settings disabled */}
            <Card role="region" aria-labelledby="referral-h">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 id="referral-h" className="flex items-center gap-2 font-serif text-step-1 font-semibold">
                        <Icon name="coin" size={20} />
                        Referral system
                    </h2>
                    <Chip tone="neutral" icon="cross">Disabled</Chip>
                </div>
                <p className="mt-2 text-ink-soft">
                    The referral system is currently disabled. Payments are now processed directly via PayHere payment gateway
                    instead of the wallet system.
                </p>
                <p className="mt-2 text-step--1 text-ink-soft">
                    Referral percentage configuration will be available again when the wallet feature is re-enabled.
                </p>
            </Card>

            <Callout tone="info" title="Current payment method">
                <p>All payments are processed directly via PayHere. Users pay with their credit or debit card during checkout.</p>
            </Callout>
        </>
    );
}
