"use client";

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Card, Statistic, Row, Col, Spin, Alert, Button } from 'antd';
import {
    BookOutlined,
    FileTextOutlined,
    QuestionCircleOutlined,
    UserOutlined,
    RocketOutlined,
    ArrowLeftOutlined
} from '@ant-design/icons';
import { adminService } from '@/services/adminService';
import { BundleStatsDto } from '@/types/admin';


export default function BundleStatsPage() {
    const params = useParams();
    const router = useRouter();
    const bundleId = Number(params.id);
    const [stats, setStats] = useState<BundleStatsDto | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const fetchStats = async () => {
            try {
                const data = await adminService.getBundleStats(bundleId);
                setStats(data);
            } catch (err) {
                console.error('Failed to load bundle stats:', err);
                setError('Failed to load bundle statistics');
            } finally {
                setLoading(false);
            }
        };
        fetchStats();
    }, [bundleId]);

    if (loading) {
        return (
            <div className="bg-surface">

                <div className="max-w-7xl mx-auto p-6 flex justify-center items-center" style={{ minHeight: '60vh' }}>
                    <Spin size="large" />
                </div>
            </div>
        );
    }

    if (error || !stats) {
        return (
            <div className="bg-surface">

                <div className="max-w-7xl mx-auto p-6">
                    <Alert
                        message="Error"
                        description={error || 'Failed to load statistics'}
                        type="error"
                        showIcon
                    />
                    <Button onClick={() => router.back()} className="mt-4">
                        Go Back
                    </Button>
                </div>
            </div>
        );
    }

    const statCards = [
        {
            title: 'Total Papers',
            value: stats.totalPapers,
            icon: <FileTextOutlined />,
            color: 'rgb(var(--c-accent))',
            bgColor: 'bg-accent-soft'
        },
        {
            title: 'Total Questions',
            value: stats.totalQuestions,
            icon: <QuestionCircleOutlined />,
            color: 'rgb(var(--c-positive))',
            bgColor: 'bg-positive-soft'
        },
        {
            title: 'Students with Access',
            value: stats.totalStudentsWithAccess,
            icon: <UserOutlined />,
            color: 'rgb(var(--c-review))',
            bgColor: 'bg-accent-soft'
        },
        {
            title: 'Total Attempts',
            value: stats.totalAttempts,
            icon: <RocketOutlined />,
            color: 'rgb(var(--c-caution))',
            bgColor: 'bg-caution-soft'
        }
    ];

    return (
        <div className="bg-surface">

            <div className="max-w-7xl mx-auto p-6">
                <div className="mb-6">
                    <Button
                        icon={<ArrowLeftOutlined />}
                        onClick={() => router.push('/admin/bundles')}
                        className="mb-4"
                    >
                        Back to Bundles
                    </Button>
                    <h1 className="text-3xl font-bold text-ink">{stats.bundleName}</h1>
                    <p className="text-ink-soft mt-2">Bundle Statistics</p>
                </div>

                <Row gutter={[16, 16]}>
                    {statCards.map((card, idx) => (
                        <Col xs={24} sm={12} lg={6} key={idx}>
                            <Card
                                className={`${card.bgColor} border-none`}
                                bodyStyle={{ padding: '24px' }}
                            >
                                <Statistic
                                    title={<span className="text-ink-soft font-medium">{card.title}</span>}
                                    value={card.value}
                                    prefix={card.icon}
                                    valueStyle={{ color: card.color, fontWeight: 'bold', fontSize: '28px' }}
                                />
                            </Card>
                        </Col>
                    ))}
                </Row>

                {/* Additional Info */}
                <Card className="mt-6" title="Summary">
                    <div className="space-y-3">
                        <div className="flex justify-between items-center border-b pb-2">
                            <span className="text-ink-soft">Bundle ID:</span>
                            <span className="font-semibold">{stats.bundleId}</span>
                        </div>
                        <div className="flex justify-between items-center border-b pb-2">
                            <span className="text-ink-soft">Average Questions per Paper:</span>
                            <span className="font-semibold">
                                {stats.totalPapers > 0
                                    ? (stats.totalQuestions / stats.totalPapers).toFixed(1)
                                    : '0'}
                            </span>
                        </div>
                        <div className="flex justify-between items-center border-b pb-2">
                            <span className="text-ink-soft">Average Attempts per Student:</span>
                            <span className="font-semibold">
                                {stats.totalStudentsWithAccess > 0
                                    ? (stats.totalAttempts / stats.totalStudentsWithAccess).toFixed(1)
                                    : '0'}
                            </span>
                        </div>
                    </div>
                </Card>
            </div>
        </div>
    );
}
