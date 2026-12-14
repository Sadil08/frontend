"use client";

import React, { useState, useEffect } from 'react';
import { Table, Button, Tag, Card, Tabs, message, InputNumber, Modal, Spin, Empty } from 'antd';
import { CheckOutlined, DollarOutlined, EyeOutlined } from '@ant-design/icons';
import ProtectedRoute from '@/components/ProtectedRoute';
import { customBundleService, CustomBundleDto } from '@/services/customBundleService';

export default function AdminCustomBundlesPage() {
    const PAGE_SIZE = 10;
    const [loading, setLoading] = useState(true);
    const [pendingBundles, setPendingBundles] = useState<CustomBundleDto[]>([]);
    const [pendingTotal, setPendingTotal] = useState(0);
    const [pendingPage, setPendingPage] = useState(1);
    const [approvedBundles, setApprovedBundles] = useState<CustomBundleDto[]>([]);
    const [approvedTotal, setApprovedTotal] = useState(0);
    const [approvedPage, setApprovedPage] = useState(1);
    const [pricePerPaper, setPricePerPaper] = useState(2);
    const [newPrice, setNewPrice] = useState(2);
    const [approving, setApproving] = useState<number | null>(null);

    const loadPending = async () => {
        const data = await customBundleService.admin.getPending(pendingPage - 1, PAGE_SIZE);
        setPendingBundles(data.content);
        setPendingTotal(data.totalElements);
    };

    const loadApproved = async () => {
        const data = await customBundleService.admin.getApproved(approvedPage - 1, PAGE_SIZE);
        setApprovedBundles(data.content);
        setApprovedTotal(data.totalElements);
    };

    // Price (loaded once).
    useEffect(() => {
        (async () => {
            try {
                const price = await customBundleService.getPricePerPaper();
                setPricePerPaper(price);
                setNewPrice(price);
            } catch (error) {
                console.error('Failed to load price', error);
            }
        })();
    }, []);

    // Pending + approved reload on their page change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    useEffect(() => { loadPending().catch(() => message.error('Failed to load pending bundles')).finally(() => setLoading(false)); }, [pendingPage]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
    useEffect(() => { loadApproved().catch(() => message.error('Failed to load approved bundles')); }, [approvedPage]);

    const handleApprove = async (bundleId: number) => {
        try {
            setApproving(bundleId);
            await customBundleService.admin.approveBundle(bundleId);
            message.success('Bundle approved for public display');
            loadPending();
            loadApproved();
        } catch (error) {
            message.error('Failed to approve bundle');
        } finally {
            setApproving(null);
        }
    };

    const handleUpdatePrice = async () => {
        try {
            await customBundleService.admin.updatePrice(newPrice);
            setPricePerPaper(newPrice);
            message.success('Price updated successfully');
        } catch (error) {
            message.error('Failed to update price');
        }
    };

    const columns = [
        {
            title: 'Bundle Name',
            dataIndex: 'name',
            key: 'name',
            render: (name: string, record: CustomBundleDto) => (
                <div>
                    <div className="font-semibold">{name}</div>
                    {record.description && (
                        <div className="text-sm text-ink-faint">{record.description}</div>
                    )}
                </div>
            )
        },
        {
            title: 'Creator',
            dataIndex: 'creatorName',
            key: 'creatorName',
        },
        {
            title: 'Papers',
            dataIndex: 'paperIds',
            key: 'papers',
            render: (paperIds: number[]) => (
                <Tag color="blue">{paperIds.length} papers</Tag>
            )
        },
        {
            title: 'Price',
            dataIndex: 'totalPrice',
            key: 'totalPrice',
            render: (price: number) => (
                <span className="font-semibold">${price?.toFixed(2) || '0.00'}</span>
            )
        },
        {
            title: 'Purchased',
            dataIndex: 'purchasedAt',
            key: 'purchasedAt',
            render: (date: string) => date ? new Date(date).toLocaleDateString() : '-'
        },
        {
            title: 'Status',
            dataIndex: 'status',
            key: 'status',
            render: (status: string) => {
                const colors: Record<string, string> = {
                    CREATED: 'default',
                    PURCHASED: 'orange',
                    APPROVED: 'green'
                };
                return <Tag color={colors[status] || 'default'}>{status}</Tag>;
            }
        },
        {
            title: 'Actions',
            key: 'actions',
            render: (_: any, record: CustomBundleDto) => (
                record.status === 'PURCHASED' ? (
                    <Button
                        type="primary"
                        icon={<CheckOutlined />}
                        onClick={() => handleApprove(record.id)}
                        loading={approving === record.id}
                    >
                        Approve
                    </Button>
                ) : (
                    <Tag color="green">Approved</Tag>
                )
            )
        }
    ];

    if (loading) {
        return (
            <ProtectedRoute allowedRoles="ADMIN">
                <div className="flex items-center justify-center">
                    <Spin size="large" />
                </div>
            </ProtectedRoute>
        );
    }

    return (
        <ProtectedRoute allowedRoles="ADMIN">
            <div className="bg-surface p-6">
                <div className="max-w-7xl mx-auto">
                    {/* Header */}
                    <div className="mb-6">
                        <h1 className="text-2xl font-bold text-ink">Custom Bundles Management</h1>
                        <p className="text-ink-soft">Approve user-created bundles for public visibility</p>
                    </div>

                    {/* Price Configuration */}
                    <Card className="mb-6">
                        <div className="flex items-center justify-between">
                            <div>
                                <h3 className="font-semibold text-ink mb-1">
                                    <DollarOutlined className="mr-2" />
                                    Price Per Paper
                                </h3>
                                <p className="text-sm text-ink-faint">
                                    Current: ${pricePerPaper.toFixed(2)} per paper
                                </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-3">
                                <InputNumber aria-label="New price per paper"
                                    value={newPrice}
                                    onChange={(value) => setNewPrice(value || 0)}
                                    min={0}
                                    precision={2}
                                    prefix="$"
                                    style={{ width: 120 }}
                                />
                                <Button
                                    type="primary"
                                    onClick={handleUpdatePrice}
                                    disabled={newPrice === pricePerPaper}
                                >
                                    Update Price
                                </Button>
                            </div>
                        </div>
                    </Card>

                    {/* Tabs for Pending/Approved */}
                    <Card>
                        <Tabs
                            defaultActiveKey="pending"
                            items={[
                                {
                                    key: 'pending',
                                    label: (
                                        <span>
                                            Pending Approval
                                            {pendingTotal > 0 && (
                                                <Tag color="orange" className="ml-2">{pendingTotal}</Tag>
                                            )}
                                        </span>
                                    ),
                                    children: pendingTotal > 0 ? (
                                        <Table
                                            dataSource={pendingBundles}
                                            columns={columns}
                                            rowKey="id"
                                            pagination={{
                                                current: pendingPage,
                                                pageSize: PAGE_SIZE,
                                                total: pendingTotal,
                                                showSizeChanger: false,
                                                onChange: (p) => setPendingPage(p),
                                            }}
                                        />
                                    ) : (
                                        <Empty description="No bundles pending approval" />
                                    )
                                },
                                {
                                    key: 'approved',
                                    label: (
                                        <span>
                                            Approved Bundles
                                            <Tag color="green" className="ml-2">{approvedTotal}</Tag>
                                        </span>
                                    ),
                                    children: approvedTotal > 0 ? (
                                        <Table
                                            dataSource={approvedBundles}
                                            columns={columns}
                                            rowKey="id"
                                            pagination={{
                                                current: approvedPage,
                                                pageSize: PAGE_SIZE,
                                                total: approvedTotal,
                                                showSizeChanger: false,
                                                onChange: (p) => setApprovedPage(p),
                                            }}
                                        />
                                    ) : (
                                        <Empty description="No approved bundles yet" />
                                    )
                                }
                            ]}
                        />
                    </Card>
                </div>
            </div>
        </ProtectedRoute>
    );
}
