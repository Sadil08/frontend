"use client";

import { useUiSettings } from '@/ui/v2';
import { DashboardScreen } from '@/ui/admin/dashboard';
import { useEffect, useState } from 'react';
import { Card, Row, Col, Statistic, Spin, Alert } from 'antd';
import {
    UserOutlined,
    BookOutlined,
    FileTextOutlined,
    QuestionCircleOutlined,
    RocketOutlined,
    DollarOutlined,
    CloudUploadOutlined
} from '@ant-design/icons';
import { adminService } from '@/services/adminService';
import { SystemStatsDto } from '@/types/admin';

import Link from 'next/link';

function AdminDashboard() {
    const [stats, setStats] = useState<SystemStatsDto | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const fetchStats = async () => {
            try {
                const data = await adminService.getSystemStats();
                setStats(data);
            } catch (err) {
                console.error('Failed to load stats:', err);
                setError('Failed to load system statistics');
            } finally {
                setLoading(false);
            }
        };
        fetchStats();
    }, []);

    if (loading) {
        return (
            <div className="bg-surface flex flex-col">

                <div className="flex-grow flex justify-center items-center">
                    <Spin size="large" />
                </div>
            </div>
        );
    }

    if (error || !stats) {
        return (
            <div className="bg-surface flex flex-col">

                <div className="max-w-7xl mx-auto p-6 w-full">
                    <Alert
                        message="Error"
                        description={error || 'Failed to load statistics'}
                        type="error"
                        showIcon
                        className="rounded-xl"
                    />
                </div>
            </div>
        );
    }

    const statCards = [
        {
            title: 'Total Users',
            value: stats.totalUsers,
            icon: <UserOutlined />,
            link: '/admin/users',
            color: 'text-accent',
            bgColor: 'bg-accent-soft',
            borderColor: 'border-line-strong'
        },
        {
            title: 'Bundles',
            value: stats.totalBundles,
            icon: <BookOutlined />,
            link: '/admin/bundles',
            color: 'text-positive',
            bgColor: 'bg-positive-soft',
            borderColor: 'border-positive'
        },
        {
            title: 'Papers',
            value: stats.totalPapers,
            icon: <FileTextOutlined />,
            link: '/admin/papers',
            color: 'text-accent',
            bgColor: 'bg-accent-soft',
            borderColor: 'border-line-strong'
        },
        {
            title: 'Total Attempts',
            value: stats.totalAttempts,
            icon: <RocketOutlined />,
            link: '#',
            color: 'text-accent',
            bgColor: 'bg-accent-soft',
            borderColor: 'border-line-strong'
        },
        {
            title: 'Revenue',
            value: stats.totalRevenue,
            icon: <DollarOutlined />,
            link: '#',
            color: 'text-accent',
            bgColor: 'bg-accent-soft',
            borderColor: 'border-line-strong',
            prefix: '$',
            precision: 2
        }
    ];

    return (
        <div className="bg-surface flex flex-col">

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full">
                <div className="mb-10 animate-slide-up">
                    <h1 className="text-3xl font-bold text-ink">Admin Dashboard</h1>
                    <p className="text-ink-soft mt-2 text-lg">System-wide statistics and management overview</p>
                </div>

                {/* Statistics Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 mb-10 animate-slide-up" style={{ animationDelay: '0.1s' }}>
                    {statCards.map((card, idx) => (
                        <Link href={card.link} key={idx} className={`block ${card.link === '#' ? 'pointer-events-none' : ''}`}>
                            <div className={`bg-surface-raised rounded-xl p-6 shadow-sm border hover:shadow-md transition-all duration-300 h-full group ${card.borderColor}`}>
                                <div className="flex items-center justify-between mb-4">
                                    <div className={`w-12 h-12 rounded-lg flex items-center justify-center text-xl ${card.bgColor} ${card.color}`}>
                                        {card.icon}
                                    </div>
                                    {card.link !== '#' && (
                                        <div className="text-ink-faint group-hover:text-accent transition-colors">
                                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                                            </svg>
                                        </div>
                                    )}
                                </div>
                                <h3 className="text-ink-faint font-medium text-sm uppercase tracking-wide mb-1">{card.title}</h3>
                                <div className="text-3xl font-bold text-ink">
                                    {card.prefix}{typeof card.value === 'number' && card.precision ? card.value.toFixed(card.precision) : card.value}
                                </div>
                            </div>
                        </Link>
                    ))}
                </div>

                {/* Quick Actions */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 animate-slide-up" style={{ animationDelay: '0.2s' }}>
                    <div className="bg-surface-raised rounded-xl shadow-sm border border-line overflow-hidden">
                        <div className="px-6 py-4 border-b border-line bg-surface/50">
                            <h3 className="font-bold text-lg text-ink">Content Management</h3>
                        </div>
                        <div className="p-6 space-y-4">
                            <Link href="/admin/bundles" className="flex items-center p-3 rounded-lg hover:bg-surface transition-colors group">
                                <div className="w-10 h-10 bg-accent-soft text-accent rounded-lg flex items-center justify-center mr-4 group-hover:bg-accent group-hover:text-accent-on transition-colors">
                                    <BookOutlined />
                                </div>
                                <div>
                                    <div className="font-semibold text-ink">Manage Bundles</div>
                                    <div className="text-sm text-ink-faint">Create and edit paper bundles</div>
                                </div>
                                <div className="ml-auto text-ink-faint group-hover:text-accent">→</div>
                            </Link>
                            <Link href="/admin/papers" className="flex items-center p-3 rounded-lg hover:bg-surface transition-colors group">
                                <div className="w-10 h-10 bg-accent-soft text-accent rounded-lg flex items-center justify-center mr-4 group-hover:bg-accent group-hover:text-accent-on transition-colors">
                                    <FileTextOutlined />
                                </div>
                                <div>
                                    <div className="font-semibold text-ink">Manage Papers</div>
                                    <div className="text-sm text-ink-faint">Add questions and manage papers</div>
                                </div>
                                <div className="ml-auto text-ink-faint group-hover:text-accent">→</div>
                            </Link>
                            <Link href="/admin/batch-import" className="flex items-center p-3 rounded-lg hover:bg-surface transition-colors group border border-dashed border-line-strong bg-accent-soft/40">
                                <div className="w-10 h-10 bg-accent-soft text-accent rounded-lg flex items-center justify-center mr-4 group-hover:bg-accent group-hover:text-accent-on transition-colors">
                                    <CloudUploadOutlined />
                                </div>
                                <div>
                                    <div className="font-semibold text-ink flex items-center gap-2">
                                        Batch Import Papers
                                        <span className="text-xs px-1.5 py-0.5 bg-accent-soft text-accent-strong rounded font-bold">AI</span>
                                    </div>
                                    <div className="text-sm text-ink-faint">Upload PDF pairs — fully automated</div>
                                </div>
                                <div className="ml-auto text-ink-faint group-hover:text-accent">→</div>
                            </Link>
                        </div>
                    </div>

                    <div className="bg-surface-raised rounded-xl shadow-sm border border-line overflow-hidden">
                        <div className="px-6 py-4 border-b border-line bg-surface/50">
                            <h3 className="font-bold text-lg text-ink">System Configuration</h3>
                        </div>
                        <div className="p-6 space-y-4">
                            <Link href="/admin/users" className="flex items-center p-3 rounded-lg hover:bg-surface transition-colors group">
                                <div className="w-10 h-10 bg-accent-soft text-accent rounded-lg flex items-center justify-center mr-4 group-hover:bg-accent group-hover:text-accent-on transition-colors">
                                    <UserOutlined />
                                </div>
                                <div>
                                    <div className="font-semibold text-ink">Manage Users</div>
                                    <div className="text-sm text-ink-faint">View and manage registered users</div>
                                </div>
                                <div className="ml-auto text-ink-faint group-hover:text-accent">→</div>
                            </Link>
                            <div className="grid grid-cols-2 gap-4 pt-2">
                                <Link href="/admin/subjects" className="px-4 py-2 bg-surface-sunken text-ink-soft rounded-lg text-center font-medium hover:bg-surface-sunken transition-colors">
                                    Subjects
                                </Link>
                                <Link href="/admin/lessons" className="px-4 py-2 bg-surface-sunken text-ink-soft rounded-lg text-center font-medium hover:bg-surface-sunken transition-colors">
                                    Lessons
                                </Link>
                                <Link href="/admin/exam-types" className="col-span-2 px-4 py-2 bg-surface-sunken text-ink-soft rounded-lg text-center font-medium hover:bg-surface-sunken transition-colors">
                                    Exam Types
                                </Link>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default function AdminDashboardRoute() {
  return useUiSettings().v2 ? <DashboardScreen /> : <AdminDashboard />;
}
