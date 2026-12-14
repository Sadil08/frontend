'use client';

import { useUiSettings } from '@/ui/v2';
import { FeedbackScreen } from '@/ui/admin/feedback';
import { useState, useEffect } from 'react';
import { Card, Tabs, Table, Modal, Button, Tag, Rate, Select, Input, message, Statistic, Row, Col } from 'antd';
import { ReviewDto } from '@/services/reviewService';
import { ImprovementDto } from '@/services/improvementService';
import { adminFeedbackService, ReviewStatus, ImprovementStatus, FeedbackStats } from '@/services/adminFeedbackService';
import type { ColumnsType } from 'antd/es/table';

const { TextArea } = Input;
const PAGE_SIZE = 10;

function AdminFeedbackPage() {
    const [loading, setLoading] = useState(false);
    const [stats, setStats] = useState<FeedbackStats | null>(null);

    // Reviews (server-side paginated + status filter)
    const [reviews, setReviews] = useState<ReviewDto[]>([]);
    const [reviewsTotal, setReviewsTotal] = useState(0);
    const [reviewsPage, setReviewsPage] = useState(1);
    const [reviewStatusFilter, setReviewStatusFilter] = useState<ReviewStatus | undefined>(undefined);
    const [selectedReview, setSelectedReview] = useState<ReviewDto | null>(null);
    const [showReviewModal, setShowReviewModal] = useState(false);

    // Improvements (server-side paginated + status filter)
    const [improvements, setImprovements] = useState<ImprovementDto[]>([]);
    const [improvementsTotal, setImprovementsTotal] = useState(0);
    const [improvementsPage, setImprovementsPage] = useState(1);
    const [improvementStatusFilter, setImprovementStatusFilter] = useState<ImprovementStatus | undefined>(undefined);
    const [selectedImprovement, setSelectedImprovement] = useState<ImprovementDto | null>(null);
    const [showImprovementModal, setShowImprovementModal] = useState(false);
    const [improvementStatus, setImprovementStatus] = useState<ImprovementStatus>('PENDING');
    const [adminNotes, setAdminNotes] = useState('');

    const loadStats = async () => {
        try {
            setStats(await adminFeedbackService.getStats());
        } catch (error) {
            console.error('Failed to load feedback stats', error);
        }
    };

    const loadReviews = async () => {
        try {
            const data = await adminFeedbackService.getAllReviews(reviewStatusFilter, reviewsPage - 1, PAGE_SIZE);
            setReviews(data.content);
            setReviewsTotal(data.totalElements);
        } catch (error) {
            message.error('Failed to load reviews');
        }
    };

    const loadImprovements = async () => {
        try {
            const data = await adminFeedbackService.getAllImprovements(improvementStatusFilter, improvementsPage - 1, PAGE_SIZE);
            setImprovements(data.content);
            setImprovementsTotal(data.totalElements);
        } catch (error) {
            message.error('Failed to load improvements');
        }
    };

    useEffect(() => { loadStats(); }, []);
    // eslint-disable-next-line react-hooks/exhaustive-deps
    useEffect(() => { loadReviews(); }, [reviewStatusFilter, reviewsPage]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
    useEffect(() => { loadImprovements(); }, [improvementStatusFilter, improvementsPage]);

    const handleApproveReview = async (id: number) => {
        setLoading(true);
        try {
            await adminFeedbackService.approveReview(id);
            message.success('Review approved');
            loadReviews();
            loadStats();
            setShowReviewModal(false);
        } catch (error) {
            message.error('Failed to approve review');
        } finally {
            setLoading(false);
        }
    };

    const handleRejectReview = async (id: number) => {
        setLoading(true);
        try {
            await adminFeedbackService.rejectReview(id);
            message.success('Review rejected');
            loadReviews();
            loadStats();
            setShowReviewModal(false);
        } catch (error) {
            message.error('Failed to reject review');
        } finally {
            setLoading(false);
        }
    };

    const handleUpdateImprovement = async () => {
        if (!selectedImprovement) return;

        setLoading(true);
        try {
            await adminFeedbackService.updateImprovementStatus(
                selectedImprovement.id,
                improvementStatus,
                adminNotes
            );
            message.success('Improvement updated');
            loadImprovements();
            loadStats();
            setShowImprovementModal(false);
        } catch (error) {
            message.error('Failed to update improvement');
        } finally {
            setLoading(false);
        }
    };

    const getStatusColor = (status: string) => {
        const colors: Record<string, string> = {
            APPROVED: 'green',
            IMPLEMENTED: 'green',
            PENDING: 'gold',
            UNDER_REVIEW: 'blue',
            REJECTED: 'red',
        };
        return colors[status] || 'default';
    };

    const reviewColumns: ColumnsType<ReviewDto> = [
        {
            title: 'User',
            dataIndex: 'userName',
            key: 'userName',
        },
        {
            title: 'Rating',
            dataIndex: 'rating',
            key: 'rating',
            render: (rating) => <Rate disabled value={rating} style={{ fontSize: 16 }} />,
        },
        {
            title: 'Preview',
            dataIndex: 'reviewText',
            key: 'preview',
            render: (text) => text.substring(0, 50) + '...',
        },
        {
            title: 'Status',
            dataIndex: 'status',
            key: 'status',
            render: (status) => <Tag color={getStatusColor(status)}>{status}</Tag>,
        },
        {
            title: 'Date',
            dataIndex: 'createdAt',
            key: 'date',
            render: (date) => new Date(date).toLocaleDateString(),
        },
        {
            title: 'Action',
            key: 'action',
            render: (_, record) => (
                <Button
                    type="link"
                    onClick={() => {
                        setSelectedReview(record);
                        setShowReviewModal(true);
                    }}
                >
                    View Details
                </Button>
            ),
        },
    ];

    const improvementColumns: ColumnsType<ImprovementDto> = [
        {
            title: 'User',
            dataIndex: 'userName',
            key: 'userName',
        },
        {
            title: 'Preview',
            dataIndex: 'improvementText',
            key: 'preview',
            render: (text) => text.substring(0, 50) + '...',
        },
        {
            title: 'Status',
            dataIndex: 'status',
            key: 'status',
            render: (status) => <Tag color={getStatusColor(status)}>{status}</Tag>,
        },
        {
            title: 'Date',
            dataIndex: 'createdAt',
            key: 'date',
            render: (date) => new Date(date).toLocaleDateString(),
        },
        {
            title: 'Action',
            key: 'action',
            render: (_, record) => (
                <Button
                    type="link"
                    onClick={() => {
                        setSelectedImprovement(record);
                        setImprovementStatus(record.status);
                        setAdminNotes(record.adminNotes || '');
                        setShowImprovementModal(true);
                    }}
                >
                    View Details
                </Button>
            ),
        },
    ];

    // SCALE-4: summary counts come from cheap COUNT queries, not from the loaded page.
    const pendingReviews = stats?.pendingReviews ?? 0;
    const pendingImprovements = stats?.pendingImprovements ?? 0;
    const approvedReviews = stats?.approvedReviews ?? 0;
    const totalImprovements = stats?.totalImprovements ?? 0;

    return (
        <div className="bg-surface p-8">
            <div className="max-w-7xl mx-auto">
                <h1 className="text-4xl font-bold text-ink mb-8">Reviews & Improvements Management</h1>

                {/* Stats */}
                <Row gutter={16} className="mb-8">
                    <Col span={6}>
                        <Card>
                            <Statistic title="Pending Reviews" value={pendingReviews} valueStyle={{ color: 'rgb(var(--c-caution))' }} />
                        </Card>
                    </Col>
                    <Col span={6}>
                        <Card>
                            <Statistic title="Approved Reviews" value={approvedReviews} valueStyle={{ color: 'rgb(var(--c-positive))' }} />
                        </Card>
                    </Col>
                    <Col span={6}>
                        <Card>
                            <Statistic title="Pending Improvements" value={pendingImprovements} valueStyle={{ color: 'rgb(var(--c-caution))' }} />
                        </Card>
                    </Col>
                    <Col span={6}>
                        <Card>
                            <Statistic title="Total Improvements" value={totalImprovements} />
                        </Card>
                    </Col>
                </Row>

                <Card>
                    <Tabs defaultActiveKey="reviews">
                        <Tabs.TabPane tab="Reviews" key="reviews">
                            <div className="mb-4">
                                <Select
                                    allowClear
                                    placeholder="Filter by status"
                                    style={{ width: 200 }}
                                    value={reviewStatusFilter}
                                    onChange={v => { setReviewStatusFilter(v); setReviewsPage(1); }}
                                    options={[
                                        { value: 'PENDING', label: 'Pending' },
                                        { value: 'APPROVED', label: 'Approved' },
                                        { value: 'REJECTED', label: 'Rejected' },
                                    ]}
                                />
                            </div>
                            <Table
                                columns={reviewColumns}
                                dataSource={reviews}
                                rowKey="id"
                                pagination={{
                                    current: reviewsPage,
                                    pageSize: PAGE_SIZE,
                                    total: reviewsTotal,
                                    showSizeChanger: false,
                                    onChange: (p) => setReviewsPage(p),
                                }}
                            />
                        </Tabs.TabPane>

                        <Tabs.TabPane tab="Improvements" key="improvements">
                            <div className="mb-4">
                                <Select
                                    allowClear
                                    placeholder="Filter by status"
                                    style={{ width: 200 }}
                                    value={improvementStatusFilter}
                                    onChange={v => { setImprovementStatusFilter(v); setImprovementsPage(1); }}
                                    options={[
                                        { value: 'PENDING', label: 'Pending' },
                                        { value: 'UNDER_REVIEW', label: 'Under Review' },
                                        { value: 'IMPLEMENTED', label: 'Implemented' },
                                        { value: 'REJECTED', label: 'Rejected' },
                                    ]}
                                />
                            </div>
                            <Table
                                columns={improvementColumns}
                                dataSource={improvements}
                                rowKey="id"
                                pagination={{
                                    current: improvementsPage,
                                    pageSize: PAGE_SIZE,
                                    total: improvementsTotal,
                                    showSizeChanger: false,
                                    onChange: (p) => setImprovementsPage(p),
                                }}
                            />
                        </Tabs.TabPane>
                    </Tabs>
                </Card>

                {/* Review Detail Modal */}
                <Modal
                    title="Review Details"
                    open={showReviewModal}
                    onCancel={() => setShowReviewModal(false)}
                    footer={
                        selectedReview?.status === 'PENDING' ? [
                            <Button key="reject" danger onClick={() => handleRejectReview(selectedReview.id)} loading={loading}>
                                Reject
                            </Button>,
                            <Button key="approve" type="primary" onClick={() => handleApproveReview(selectedReview.id)} loading={loading}>
                                Approve
                            </Button>,
                        ] : null
                    }
                    width={600}
                >
                    {selectedReview && (
                        <div className="space-y-4">
                            <div>
                                <p className="text-sm text-ink-faint">User</p>
                                <p className="font-medium">{selectedReview.userName} ({selectedReview.userEmail})</p>
                            </div>
                            <div>
                                <p className="text-sm text-ink-faint">Rating</p>
                                <Rate disabled value={selectedReview.rating} />
                            </div>
                            <div>
                                <p className="text-sm text-ink-faint">Review</p>
                                <p className="mt-1">{selectedReview.reviewText}</p>
                            </div>
                            <div>
                                <p className="text-sm text-ink-faint">Status</p>
                                <Tag color={getStatusColor(selectedReview.status)}>{selectedReview.status}</Tag>
                            </div>
                            <div>
                                <p className="text-sm text-ink-faint">Submitted</p>
                                <p>{new Date(selectedReview.createdAt).toLocaleString()}</p>
                            </div>
                        </div>
                    )}
                </Modal>

                {/* Improvement Detail Modal */}
                <Modal
                    title="Improvement Details"
                    open={showImprovementModal}
                    onCancel={() => setShowImprovementModal(false)}
                    footer={[
                        <Button key="cancel" onClick={() => setShowImprovementModal(false)}>
                            Cancel
                        </Button>,
                        <Button key="save" type="primary" onClick={handleUpdateImprovement} loading={loading}>
                            Save
                        </Button>,
                    ]}
                    width={700}
                >
                    {selectedImprovement && (
                        <div className="space-y-4">
                            <div>
                                <p className="text-sm text-ink-faint">User</p>
                                <p className="font-medium">{selectedImprovement.userName} ({selectedImprovement.userEmail})</p>
                            </div>
                            <div>
                                <p className="text-sm text-ink-faint">Improvement Suggestion</p>
                                <p className="mt-1">{selectedImprovement.improvementText}</p>
                            </div>
                            {selectedImprovement.issueDescription && (
                                <div>
                                    <p className="text-sm text-ink-faint">Issues Described</p>
                                    <p className="mt-1">{selectedImprovement.issueDescription}</p>
                                </div>
                            )}
                            <div>
                                <p className="text-sm text-ink-faint mb-2">Status</p>
                                <Select
                                    value={improvementStatus}
                                    onChange={setImprovementStatus}
                                    className="w-full"
                                >
                                    <Select.Option value="PENDING">Pending</Select.Option>
                                    <Select.Option value="UNDER_REVIEW">Under Review</Select.Option>
                                    <Select.Option value="IMPLEMENTED">Implemented</Select.Option>
                                    <Select.Option value="REJECTED">Rejected</Select.Option>
                                </Select>
                            </div>
                            <div>
                                <p className="text-sm text-ink-faint mb-2">Admin Notes</p>
                                <TextArea
                                    value={adminNotes}
                                    onChange={(e) => setAdminNotes(e.target.value)}
                                    rows={4}
                                    placeholder="Add notes about this improvement..."
                                    maxLength={500}
                                />
                            </div>
                        </div>
                    )}
                </Modal>
            </div>
        </div>
    );
}

export default function FeedbackRoute() {
  return useUiSettings().v2 ? <FeedbackScreen /> : <AdminFeedbackPage />;
}
