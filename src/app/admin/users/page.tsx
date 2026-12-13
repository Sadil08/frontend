"use client";

import { useUiSettings } from '@/ui/v2';
import { UsersScreen } from '@/ui/admin/people';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { message, Tag } from 'antd';
import { adminService } from '@/services/adminService';
import { AdminUserDto } from '@/types/admin';
import { ListTable } from '@/components/ListTable';
import { Input } from 'antd';

const { Search } = Input;

function UserListPage() {
    const router = useRouter();
    const [users, setUsers] = useState<AdminUserDto[]>([]);
    const [loading, setLoading] = useState(true);
    const [pagination, setPagination] = useState({
        current: 1,
        pageSize: 10,
        total: 0
    });
    const [searchText, setSearchText] = useState('');

    const fetchUsers = async (page = 1, size = 10, search = searchText) => {
        setLoading(true);
        try {
            // Backend uses 0-indexed pages
            const data = await adminService.getUsers(search, page - 1, size);
            setUsers(data.content);
            setPagination(prev => ({
                ...prev,
                current: page,
                pageSize: size,
                total: data.totalElements
            }));
        } catch (error) {
            console.error('Failed to load users:', error);
            message.error('Failed to load users');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchUsers();
    }, []);

    const onSearch = (value: string) => {
        setSearchText(value);
        fetchUsers(1, pagination.pageSize, value);
    };

    const handleTableChange = (pagination: any) => {
        fetchUsers(pagination.current, pagination.pageSize, searchText);
    };



    const columns = [
        {
            title: 'ID',
            dataIndex: 'id',
            key: 'id',
            width: 70
        },
        {
            title: 'Username',
            dataIndex: 'username',
            key: 'username',
            width: 150,
            render: (text: string) => <span className="font-medium text-ink">{text}</span>
        },
        {
            title: 'Email',
            dataIndex: 'email',
            key: 'email',
            width: 200,
            render: (text: string) => <span className="text-ink-soft">{text}</span>
        },
        {
            title: 'Role',
            dataIndex: 'role',
            key: 'role',
            width: 100,
            render: (role: string) => (
                <Tag color={role === 'ADMIN' ? 'red' : 'blue'} className="rounded-full px-2">
                    {role}
                </Tag>
            )
        },
        {
            title: 'Bundles Purchased',
            dataIndex: 'totalBundlesPurchased',
            key: 'totalBundlesPurchased',
            width: 130,
            render: (val: number) => <span className="font-medium">{val}</span>
        },
        {
            title: 'Total Attempts',
            dataIndex: 'totalAttempts',
            key: 'totalAttempts',
            width: 120,
            render: (val: number) => <span className="font-medium">{val}</span>
        },
        {
            title: 'Created',
            dataIndex: 'createdAt',
            key: 'createdAt',
            width: 120,
            render: (date: string) => <span className="text-ink-faint">{new Date(date).toLocaleDateString()}</span>
        }
    ];

    return (
        <div className="bg-surface flex flex-col">

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full">
                <div className="mb-8 animate-slide-up">
                    <div className="flex justify-between items-center">
                        <div>
                            <h1 className="text-3xl font-bold text-ink">User Management</h1>
                            <p className="text-ink-soft mt-1 text-lg">View and manage user accounts</p>
                        </div>
                        <div className="w-64">
                            <Search
                                placeholder="Search by name or email"
                                onSearch={onSearch}
                                enterButton
                                allowClear
                            />
                        </div>
                    </div>
                </div>
                <div className="bg-surface-raised rounded-xl shadow-sm border border-line overflow-hidden animate-slide-up" style={{ animationDelay: '0.1s' }}>
                    <ListTable
                        data={users}
                        columns={columns}
                        loading={loading}
                        onView={(record) => router.push(`/admin/users/${record.id}`)}
                        pagination={{
                            ...pagination,
                            showSizeChanger: true,
                            onChange: (page: number, pageSize: number) => fetchUsers(page, pageSize, searchText)
                        }}
                    />
                </div>
            </div>
        </div>
    );
}

export default function UsersRoute() {
  return useUiSettings().v2 ? <UsersScreen /> : <UserListPage />;
}
