'use client';

import { useUiSettings } from '@/ui/v2';
import { SchoolsScreen } from '@/ui/admin/people';
import React, { useCallback, useEffect, useState } from 'react';
import { Table, Button, Modal, Form, Input, message, Card, Tag, Typography, Popconfirm } from 'antd';
import { PlusOutlined, BankOutlined, MailOutlined } from '@ant-design/icons';
import ProtectedRoute from '@/components/ProtectedRoute';
import { schoolAdminService, SchoolDto, SchoolCreateRequest } from '@/services/schoolAdminService';
import { unwrapPage } from '@/utils/pagination';

const { Title, Paragraph } = Typography;
const PAGE_SIZE = 20;

const SchoolsPage: React.FC = () => {
  const [schools, setSchools] = useState<SchoolDto[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0); // 0-indexed
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form] = Form.useForm<SchoolCreateRequest>();

  const fetchSchools = useCallback(async (p: number) => {
    setLoading(true);
    try {
      const { items, total } = unwrapPage(await schoolAdminService.list(p, PAGE_SIZE));
      setSchools(items);
      setTotal(total);
    } catch {
      // apiClient already shows a friendly toast
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSchools(page);
  }, [page, fetchSchools]);

  const handleCreate = async () => {
    try {
      const values = await form.validateFields();
      setSubmitting(true);
      await schoolAdminService.create(values);
      message.success('School created. The admin will receive an email to set their password.');
      setModalOpen(false);
      form.resetFields();
      fetchSchools(0);
      setPage(0);
    } catch (e: any) {
      if (e?.errorFields) return; // form validation handled inline
      // create error already toasted by apiClient
    } finally {
      setSubmitting(false);
    }
  };

  const columns = [
    { title: 'ID', dataIndex: 'id', key: 'id', width: 70 },
    { title: 'Name', dataIndex: 'name', key: 'name' },
    { title: 'Country', dataIndex: 'country', key: 'country', width: 110 },
    { title: 'Contact', dataIndex: 'contactEmail', key: 'contactEmail' },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 120,
      render: (s: string) => <Tag color={s === 'ACTIVE' ? 'green' : 'default'}>{s}</Tag>,
    },
    { title: 'Plan', dataIndex: 'planTier', key: 'planTier', width: 110 },
    {
      title: 'Admin access',
      key: 'resend',
      width: 160,
      render: (_: unknown, r: SchoolDto) => (
        <Popconfirm
          title="Resend set-password link?"
          description="Sends a fresh OTP to this school's admin(s)."
          onConfirm={async () => {
            try {
              const res = await schoolAdminService.resendAdminInvite(r.id);
              message.success(`Set-password OTP resent to ${res.emails.join(', ') || 'the school admin'}`);
            } catch {
              /* apiClient toasts the error */
            }
          }}
        >
          <Button size="small" icon={<MailOutlined />}>Resend invite</Button>
        </Popconfirm>
      ),
    },
  ];

  return (
    <ProtectedRoute allowedRoles="ADMIN">
      <div className="max-w-6xl mx-auto p-6">
        <div className="flex items-center justify-between mb-4">
          <Title level={3} className="!mb-0">
            <BankOutlined className="mr-2" /> Schools
          </Title>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setModalOpen(true)}>
            Create school
          </Button>
        </div>
        <Paragraph type="secondary">
          Onboard a school and its first administrator. The administrator receives an email to set
          their password, then signs in to manage classes, teachers and papers.
        </Paragraph>

        <Card>
          <Table
            rowKey="id"
            loading={loading}
            columns={columns}
            dataSource={schools}
            pagination={{
              current: page + 1,
              pageSize: PAGE_SIZE,
              total,
              onChange: (p) => setPage(p - 1),
              showSizeChanger: false,
            }}
          />
        </Card>

        <Modal
          title="Create school"
          open={modalOpen}
          onOk={handleCreate}
          confirmLoading={submitting}
          onCancel={() => setModalOpen(false)}
          okText="Create"
          destroyOnClose
        >
          <Form form={form} layout="vertical" requiredMark>
            <Form.Item name="name" label="School name" rules={[{ required: true, message: 'Required' }]}>
              <Input placeholder="Greenwood College" />
            </Form.Item>
            <Form.Item name="country" label="Country" rules={[{ required: true, message: 'Required' }]}>
              <Input placeholder="LK" />
            </Form.Item>
            <Form.Item
              name="contactEmail"
              label="School contact email"
              rules={[{ required: true, type: 'email', message: 'Valid email required' }]}
            >
              <Input placeholder="office@greenwood.edu" />
            </Form.Item>
            <Form.Item name="adminName" label="First admin — name" rules={[{ required: true, message: 'Required' }]}>
              <Input placeholder="Pat Principal" />
            </Form.Item>
            <Form.Item
              name="adminEmail"
              label="First admin — email"
              rules={[{ required: true, type: 'email', message: 'Valid email required' }]}
            >
              <Input placeholder="principal@greenwood.edu" />
            </Form.Item>
          </Form>
        </Modal>
      </div>
    </ProtectedRoute>
  );
};

export default function SchoolsRoute() {
  return useUiSettings().v2 ? <SchoolsScreen /> : <SchoolsPage />;
}
