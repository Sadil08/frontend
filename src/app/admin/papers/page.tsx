"use client";

import { useEffect, useState } from 'react';
import { Button, Modal, Form, Input, Select, InputNumber, message, Tag, Statistic, Pagination } from 'antd';
import { PlusOutlined, EditOutlined, CloudUploadOutlined } from '@ant-design/icons';
import { adminService } from '@/services/adminService';
import { AdminPaperDto, PaperCreateDto, AdminBundleDto, SystemStatsDto } from '@/types/admin';
import { ListTable } from '@/components/ListTable';

import { useRouter } from 'next/navigation';
import { SubjectDto } from '@/types';

export default function PaperManagementPage() {
    const router = useRouter();
    const [papers, setPapers] = useState<AdminPaperDto[]>([]);
    const [bundles, setBundles] = useState<AdminBundleDto[]>([]);
    const [subjects, setSubjects] = useState<SubjectDto[]>([]);
    const [stats, setStats] = useState<SystemStatsDto | null>(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [currentPage, setCurrentPage] = useState(1);
    const [totalPapers, setTotalPapers] = useState(0);
    const [loading, setLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingId, setEditingId] = useState<number | null>(null);
    const [form] = Form.useForm();
    const pageSize = 10;

    // SCALE-3: reload only the current page of papers + the (cheap COUNT) global stats.
    // Used on mount, on search/page change, and after create/update/delete.
    const fetchData = async () => {
        try {
            const [page, statsData] = await Promise.all([
                adminService.getPapers(searchQuery, currentPage - 1, pageSize),
                adminService.getSystemStats()
            ]);
            setPapers(page.content);
            setTotalPapers(page.totalElements);
            setStats(statsData);
        } catch (error) {
            console.error('Failed to load papers:', error);
            message.error('Failed to load papers');
        }
    };

    // Form option data (bundles, subjects) — loaded once, not per page.
    useEffect(() => {
        (async () => {
            try {
                const [bundlesData, subjectsData] = await Promise.all([
                    adminService.getBundles(),
                    adminService.getSubjects()
                ]);
                setBundles(bundlesData);
                setSubjects(subjectsData);
            } catch (error) {
                console.error('Failed to load form options:', error);
            }
        })();
    }, []);

    // Debounced server-side search + pagination.
    useEffect(() => {
        const handle = setTimeout(async () => {
            await fetchData();
            setLoading(false);
        }, 300);
        return () => clearTimeout(handle);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [searchQuery, currentPage]);

    const handleAdd = () => {
        setEditingId(null);
        form.resetFields();
        setIsModalOpen(true);
    };

    const handleEdit = (record: AdminPaperDto) => {
        setEditingId(record.id);
        form.setFieldsValue({
            name: record.name,
            description: record.description,
            type: record.type,
            maxFreeAttempts: record.maxFreeAttempts,
            totalMarks: record.totalMarks,
            bundleIds: record.bundleIds,
            subjectId: record.subjectId,
            videoUrl: record.videoUrl
        });
        setIsModalOpen(true);
    };

    const handleDelete = async (record: AdminPaperDto) => {
        Modal.confirm({
            title: 'Delete Paper',
            content: `Are you sure you want to delete "${record.name}"? This will also delete all associated questions.`,
            okText: 'Delete',
            okType: 'danger',
            onOk: async () => {
                try {
                    await adminService.deletePaper(record.id);
                    message.success('Paper deleted successfully');
                    fetchData();
                } catch (error) {
                    console.error('Failed to delete paper:', error);
                    message.error('Failed to delete paper');
                }
            }
        });
    };

    const handleEditQuestions = (record: AdminPaperDto) => {
        router.push(`/admin/papers/${record.id}/edit`);
    };

    const handleSubmit = async (values: any) => {
        try {
            const paperData: PaperCreateDto = {
                name: values.name,
                description: values.description,
                type: values.type,
                maxFreeAttempts: values.maxFreeAttempts || 3,
                totalMarks: values.totalMarks || undefined,
                bundleIds: values.bundleIds || [],
                subjectId: values.subjectId || undefined,
                videoUrl: values.videoUrl || undefined
            };

            if (editingId) {
                await adminService.updatePaper(editingId, paperData);
                message.success('Paper updated successfully');
            } else {
                await adminService.createPaper(paperData);
                message.success('Paper created successfully');
            }
            setIsModalOpen(false);
            fetchData();
        } catch (error) {
            console.error('Operation failed:', error);
            message.error('Operation failed');
        }
    };

    const renderBundles = (bundleIds: number[]) => {
        if (!bundleIds || bundleIds.length === 0) return <Tag className="rounded-full">No Bundle</Tag>;
        return (
            <div className="flex flex-wrap gap-1">
                {bundleIds.map(id => {
                    const bundle = bundles.find(b => b.id === id);
                    return (
                        <Tag key={id} className="rounded-full bg-accent-soft text-accent-strong border-line-strong">
                            {bundle ? bundle.name : `Bundle #${id}`}
                        </Tag>
                    );
                })}
            </div>
        );
    };

    const columns = [
        {
            title: 'ID',
            dataIndex: 'id',
            key: 'id',
            width: 70
        },
        {
            title: 'Name',
            dataIndex: 'name',
            key: 'name',
            width: 200,
            render: (text: string) => <span className="font-medium text-ink">{text}</span>
        },
        {
            title: 'Type',
            dataIndex: 'type',
            key: 'type',
            width: 100,
            render: (type: string) => (
                <Tag color={type === 'MCQ' ? 'blue' : type === 'ESSAY' ? 'green' : 'purple'} className="rounded-full px-2">
                    {type}
                </Tag>
            )
        },
        {
            title: 'Bundles',
            dataIndex: 'bundleIds',
            key: 'bundleIds',
            width: 200,
            render: (bundleIds: number[]) => renderBundles(bundleIds)
        },
        {
            title: 'Questions',
            key: 'questions',
            width: 100,
            render: (_: any, record: AdminPaperDto) => (
                <div className="flex items-center gap-1 text-ink-soft">
                    <span className="font-medium">{record.questions.length}</span>
                </div>
            )
        },
        {
            title: 'Total Marks',
            dataIndex: 'totalMarks',
            key: 'totalMarks',
            width: 110,
            render: (marks: number | null | undefined) =>
                marks ? <Tag color="blue" className="rounded-full">{marks}</Tag> : <Tag color="orange" className="rounded-full">Not Set</Tag>
        },
        {
            title: 'Max Attempts',
            dataIndex: 'maxFreeAttempts',
            key: 'maxFreeAttempts',
            width: 110
        },
        {
            title: 'Total Attempts',
            dataIndex: 'totalAttempts',
            key: 'totalAttempts',
            width: 120
        },
        {
            title: 'Avg Score',
            dataIndex: 'averageScore',
            key: 'averageScore',
            width: 100,
            render: (score: number) => (
                <Tag color={score >= 70 ? 'green' : score >= 50 ? 'orange' : 'red'} className="rounded-full">
                    {score.toFixed(1)}%
                </Tag>
            )
        },
        {
            title: 'Actions',
            key: 'actions',
            fixed: 'right' as const,
            width: 120,
            render: (_: any, record: AdminPaperDto) => (
                <Button
                    type="link"
                    icon={<EditOutlined />}
                    onClick={() => handleEditQuestions(record)}
                    size="small"
                    className="text-accent hover:text-accent-strong"
                >
                    Questions
                </Button>
            )
        }
    ];

    return (
        <div className="bg-surface flex flex-col">

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-8 gap-4 animate-slide-up">
                    <div>
                        <h1 className="text-3xl font-bold text-ink">Paper Management</h1>
                        <p className="text-ink-soft mt-1 text-lg">Manage papers and view statistics</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                        <Button
                            icon={<CloudUploadOutlined />}
                            onClick={() => router.push('/admin/batch-import')}
                            size="large"
                            className="border-accent text-accent hover:border-accent hover:text-accent-strong"
                        >
                            Batch Import (AI)
                        </Button>
                        <Button
                            type="primary"
                            icon={<PlusOutlined />}
                            onClick={handleAdd}
                            size="large"
                            className="bg-accent hover:bg-accent-strong border-none shadow-md"
                        >
                            Add Paper
                        </Button>
                    </div>
                </div>

                {/* Summary Stats */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8 animate-slide-up" style={{ animationDelay: '0.1s' }}>
                    <div className="bg-surface-raised p-6 rounded-xl shadow-sm border border-line hover:shadow-md transition-shadow">
                        <Statistic
                            title={<span className="text-ink-faint font-medium">Total Papers</span>}
                            value={stats?.totalPapers ?? totalPapers}
                            valueStyle={{ color: 'rgb(var(--c-accent))', fontWeight: 'bold', fontSize: '2rem' }}
                        />
                    </div>
                    <div className="bg-surface-raised p-6 rounded-xl shadow-sm border border-line hover:shadow-md transition-shadow">
                        <Statistic
                            title={<span className="text-ink-faint font-medium">Total Questions</span>}
                            value={stats?.totalQuestions ?? 0}
                            valueStyle={{ color: 'rgb(var(--c-positive))', fontWeight: 'bold', fontSize: '2rem' }}
                        />
                    </div>
                    <div className="bg-surface-raised p-6 rounded-xl shadow-sm border border-line hover:shadow-md transition-shadow">
                        <Statistic
                            title={<span className="text-ink-faint font-medium">Total Attempts</span>}
                            value={stats?.totalAttempts ?? 0}
                            valueStyle={{ color: 'rgb(var(--c-ink))', fontWeight: 'bold', fontSize: '2rem' }}
                        />
                    </div>
                    <div className="bg-surface-raised p-6 rounded-xl shadow-sm border border-line hover:shadow-md transition-shadow">
                        <Statistic
                            title={<span className="text-ink-faint font-medium">Total Users</span>}
                            value={stats?.totalUsers ?? 0}
                            valueStyle={{ color: 'rgb(var(--c-caution))', fontWeight: 'bold', fontSize: '2rem' }}
                        />
                    </div>
                </div>

                <div className="bg-surface-raised rounded-xl shadow-sm border border-line overflow-hidden animate-slide-up" style={{ animationDelay: '0.2s' }}>
                    <div className="p-4 border-b border-line">
                        <Input.Search
                            placeholder="Search papers by name..."
                            allowClear
                            value={searchQuery}
                            onChange={e => { setSearchQuery(e.target.value); setCurrentPage(1); }}
                            style={{ maxWidth: 320 }}
                        />
                    </div>
                    {/* Disable the Table's own pagination (it would re-slice the page data)
                        and drive pages from the server total below. */}
                    <ListTable
                        data={papers}
                        columns={columns}
                        loading={loading}
                        onEdit={handleEdit}
                        onDelete={handleDelete}
                        pagination={false}
                    />
                    {totalPapers > pageSize && (
                        <div className="flex justify-end px-6 py-4 border-t border-line">
                            <Pagination
                                current={currentPage}
                                total={totalPapers}
                                pageSize={pageSize}
                                showSizeChanger={false}
                                showTotal={t => `Total ${t} papers`}
                                onChange={p => setCurrentPage(p)}
                            />
                        </div>
                    )}
                </div>

                <Modal
                    title={<span className="text-xl font-bold text-ink">{editingId ? 'Edit Paper' : 'Add Paper'}</span>}
                    open={isModalOpen}
                    onCancel={() => setIsModalOpen(false)}
                    onOk={() => form.submit()}
                    width={600}
                    okText={editingId ? 'Update' : 'Create'}
                    okButtonProps={{ className: "bg-accent hover:bg-accent-strong" }}
                    centered
                    className="rounded-xl overflow-hidden"
                >
                    <Form form={form} layout="vertical" onFinish={handleSubmit} className="mt-4">
                        <Form.Item
                            name="name"
                            label="Name"
                            rules={[{ required: true, message: 'Name is required' }]}
                        >
                            <Input placeholder="e.g., Algebra Test 1" className="rounded-lg" />
                        </Form.Item>
                        <Form.Item
                            name="description"
                            label="Description"
                            rules={[{ required: true, message: 'Description is required' }]}
                        >
                            <Input.TextArea rows={3} placeholder="Describe the paper content..." className="rounded-lg" />
                        </Form.Item>
                        <Form.Item
                            name="videoUrl"
                            label="Explained Video URL (Optional)"
                            tooltip="Link to a YouTube video explaining this paper. Students can watch this in their attempt history."
                            rules={[
                                { type: 'url', message: 'Please enter a valid URL' }
                            ]}
                        >
                            <Input placeholder="https://www.youtube.com/watch?v=..." />
                        </Form.Item>

                        <Form.Item
                            name="type"
                            label="Type"
                            rules={[{ required: true, message: 'Type is required' }]}
                        >
                            <Select placeholder="Select type" className="rounded-lg">
                                <Select.Option value="MCQ">MCQ Only</Select.Option>
                                <Select.Option value="ESSAY">Essay Only</Select.Option>
                                <Select.Option value="MIXED">Mixed (MCQ + Essay)</Select.Option>
                            </Select>
                        </Form.Item>
                        <Form.Item name="bundleIds" label="Assign to Bundles (Optional)">
                            <Select
                                mode="multiple"
                                showSearch
                                optionFilterProp="children"
                                placeholder="Select bundles"
                                allowClear
                                className="rounded-lg"
                            >
                                {bundles.map(b => (
                                    <Select.Option key={b.id} value={b.id}>
                                        {b.name}
                                    </Select.Option>
                                ))}
                            </Select>
                        </Form.Item>
                        <Form.Item name="subjectId" label="Subject (Optional)" tooltip="Used for AI extraction context">
                            <Select showSearch optionFilterProp="children" placeholder="Select subject" allowClear className="rounded-lg">
                                {subjects.map(s => (
                                    <Select.Option key={s.id} value={s.id}>
                                        {s.name}
                                    </Select.Option>
                                ))}
                            </Select>
                        </Form.Item>
                        <Form.Item
                            name="totalMarks"
                            label="Total Marks"
                            rules={[
                                { required: true, message: 'Total marks is required' },
                                { type: 'number', min: 1, message: 'Total marks must be at least 1' }
                            ]}
                            initialValue={100}
                            tooltip="Total marks for this paper. Final scores will be scaled to this value based on question marks."
                        >
                            <InputNumber min={1} className="w-full rounded-lg" placeholder="e.g., 100" />
                        </Form.Item>
                        <Form.Item
                            name="maxFreeAttempts"
                            label="Max Free Attempts"
                            initialValue={3}
                        >
                            <InputNumber min={1} className="w-full rounded-lg" />
                        </Form.Item>
                    </Form>
                </Modal>
            </div>
        </div>
    );
}
