import React, { useState } from 'react';
import { Modal, Button, message, Divider, Typography } from 'antd';
import { LockOutlined, SafetyCertificateOutlined } from '@ant-design/icons';
import { paymentService, PaymentOrderRequest } from '@/services/paymentService';

const { Text, Title } = Typography;

interface PayHereCheckoutProps {
    visible: boolean;
    /** Display only. The server computes the real price when the order is created. */
    amount: number;
    description: string;
    order: PaymentOrderRequest;
    onClose: () => void;
}

/**
 * Confirmation step before redirecting to PayHere's hosted checkout. Card details are entered on
 * PayHere's page, never in our app.
 */
const PayHereCheckout: React.FC<PayHereCheckoutProps> = ({ visible, amount, description, order, onClose }) => {
    const [redirecting, setRedirecting] = useState(false);

    const handlePay = async () => {
        setRedirecting(true);
        try {
            await paymentService.startCheckout(order);
        } catch (error: any) {
            setRedirecting(false);
            message.error(error?.response?.data?.error || 'Could not start checkout. Please try again.');
        }
    };

    return (
        <Modal
            title={
                <div className="flex items-center gap-2 text-primary-600">
                    <SafetyCertificateOutlined />
                    <span>Secure Checkout</span>
                </div>
            }
            open={visible}
            onCancel={!redirecting ? onClose : undefined}
            footer={null}
            maskClosable={!redirecting}
            width={480}
        >
            <div className="mb-6 bg-slate-50 p-4 rounded-lg border border-slate-100">
                <div className="flex justify-between items-center mb-1">
                    <Text className="text-gray-500">Item</Text>
                    <Text strong>{description}</Text>
                </div>
                <Divider className="my-2" />
                <div className="flex justify-between items-center">
                    <Text className="text-lg">Total</Text>
                    <Title level={3} className="m-0 text-primary-600">
                        ${amount.toFixed(2)} USD
                    </Title>
                </div>
            </div>

            <Button
                type="primary"
                block
                size="large"
                loading={redirecting}
                onClick={handlePay}
                className="h-12 font-semibold text-lg"
            >
                Continue to PayHere
            </Button>

            <div className="mt-4 text-center">
                <Text type="secondary" className="text-xs">
                    <LockOutlined /> You will enter your card details on PayHere&apos;s secure page.
                </Text>
            </div>
        </Modal>
    );
};

export default PayHereCheckout;
