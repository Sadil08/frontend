"use client";

import React, { useState } from 'react';
import { Modal, Button, InputNumber, message } from 'antd';
import { ShoppingCartOutlined, ThunderboltOutlined, CreditCardOutlined } from '@ant-design/icons';
import PayHereCheckout from '@/components/PayHereCheckout';
interface ExtraAttemptsModalProps {
    visible: boolean;
    onClose: () => void;
    paperId: number;
    bundleId?: number;
    onPurchaseSuccess: () => void;
}

/**
 * Modal for purchasing extra attempts for a paper.
 * 
 * WALLET_DISABLED: Previously debited wallet directly.
 * Now uses PayHere payment flow for card-based payments.
 */
export const ExtraAttemptsModal: React.FC<ExtraAttemptsModalProps> = ({
    visible,
    onClose,
    paperId,
    bundleId,
    onPurchaseSuccess
}) => {
    const [quantity, setQuantity] = useState(1);
    const [purchasing, setPurchasing] = useState(false);
    const [showPayment, setShowPayment] = useState(false);

    const pricePerAttempt = 5.00;
    const totalPrice = quantity * pricePerAttempt;

    return (
        <>
            <Modal
                title={
                    <div className="flex items-center gap-2">
                        <ThunderboltOutlined className="text-accent" />
                        <span>Purchase Extra Attempts</span>
                    </div>
                }
                open={visible}
                onCancel={onClose}
                footer={null}
                width={500}
            >
                <div className="py-4">
                    {/* Info Section */}
                    <div className="bg-accent-soft border border-accent rounded-lg p-4 mb-6">
                        <div className="flex items-start gap-3">
                            <div className="w-10 h-10 bg-accent-soft rounded-full flex items-center justify-center flex-shrink-0">
                                <ShoppingCartOutlined className="text-accent text-lg" />
                            </div>
                            <div>
                                <h4 className="font-semibold text-ink mb-1">Get More Attempts</h4>
                                <p className="text-sm text-ink-soft">
                                    Purchase additional attempts to continue practicing this paper.
                                    Each attempt gives you another chance to improve your score.
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* Quantity Selector */}
                    <div className="mb-6">
                        <label className="block text-sm font-medium text-ink-soft mb-2">
                            Number of Attempts
                        </label>
                        <InputNumber
                            min={1}
                            max={10}
                            value={quantity}
                            onChange={(value) => setQuantity(value || 1)}
                            className="w-full"
                            size="large"
                        />
                        <p className="text-xs text-ink-soft mt-1">
                            You can purchase up to 10 extra attempts at a time
                        </p>
                    </div>

                    {/* Price Breakdown */}
                    <div className="bg-surface-sunken rounded-lg p-4 mb-6">
                        <div className="flex justify-between items-center mb-2">
                            <span className="text-ink-soft">Price per attempt</span>
                            <span className="font-medium">${pricePerAttempt.toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between items-center mb-2">
                            <span className="text-ink-soft">Quantity</span>
                            <span className="font-medium">×{quantity}</span>
                        </div>
                        <div className="border-t border-line-strong my-2"></div>
                        <div className="flex justify-between items-center">
                            <span className="text-lg font-bold text-ink">Total</span>
                            <span className="text-2xl font-bold text-accent">${totalPrice.toFixed(2)}</span>
                        </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex gap-3">
                        <Button
                            onClick={onClose}
                            size="large"
                            className="flex-1"
                            disabled={purchasing}
                        >
                            Cancel
                        </Button>
                        <Button
                            type="primary"
                            onClick={() => setShowPayment(true)}
                            loading={purchasing}
                            size="large"
                            icon={<CreditCardOutlined />}
                            className="flex-1 bg-accent hover:bg-accent"
                        >
                            Pay with Card
                        </Button>
                    </div>
                </div>
            </Modal>

            {/* PayHere Checkout Modal */}
            <PayHereCheckout
                visible={showPayment}
                amount={totalPrice}
                description={`${quantity} extra attempt${quantity > 1 ? 's' : ''} purchase`}
                order={{ kind: 'EXTRA_ATTEMPTS', paperId, bundleId: bundleId as number, attemptsCount: quantity }}
                onClose={() => setShowPayment(false)}
            />
        </>
    );
};
