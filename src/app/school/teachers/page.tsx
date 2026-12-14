"use client";

import React, { useCallback, useEffect, useState } from 'react';
import { Card, Typography, Table, Button, Modal, Form, Input, message, Tag, Space } from 'antd';
import { MailOutlined, CopyOutlined } from '@ant-design/icons';
import { schoolInviteService } from '@/services/schoolService';
import { SchoolInviteDto } from '@/types/school';

const { Title, Paragraph } = Typography;

export default function SchoolTeachersPage() {
  const [invites, setInvites] = useState<SchoolInviteDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form] = Form.useForm<{ email: string }>();

  const fetchInvites = useCallback(async () => {
    setLoading(true);
    try {
      setInvites(await schoolInviteService.list());
    } catch {
      /* toast handled by apiClient */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchInvites();
  }, [fetchInvites]);

  const handleInvite = async () => {
    try {
      const v = await form.validateFields();
      setSubmitting(true);
      const invite = await schoolInviteService.create(v.email);
      message.success('Teacher invited');
      // Surface the acceptance link so the admin can deliver it (also emailed by the backend).
      Modal.info({
        title: 'Invite created',
        content: `Share this acceptance link with ${invite.email}: ${window.location.origin}/invite/accept?token=${invite.token}`,
      });
      setOpen(false);
      form.resetFields();
      fetchInvites();
    } catch (e: any) {
      if (e?.errorFields) return;
    } finally {
      setSubmitting(false);
    }
  };

  const columns = [
    { title: 'Email', dataIndex: 'email', key: 'email' },
    { title: 'Role', dataIndex: 'role', key: 'role', width: 110 },
    {
      title: 'Status', dataIndex: 'status', key: 'status', width: 130,
      render: (s: string) => <Tag color={s === 'ACCEPTED' ? 'green' : s === 'EXPIRED' ? 'red' : 'orange'}>{s}</Tag>,
    },
    { title: 'Expires', dataIndex: 'expiresAt', key: 'expiresAt' },
    {
      title: 'Link', key: 'link',
      render: (_: unknown, r: SchoolInviteDto) => (
        <Button size="small" icon={<CopyOutlined />} onClick={() => {
          navigator.clipboard?.writeText(`${window.location.origin}/invite/accept?token=${r.token}`);
          message.success('Invite link copied');
        }}>Copy link</Button>
      ),
    },
  ];

  return (
    <div className="max-w-6xl mx-auto p-6">
      <div className="flex items-center justify-between mb-4">
        <Title level={1} className="!mb-0 !text-2xl">Teachers</Title>
        <Button type="primary" icon={<MailOutlined />} onClick={() => setOpen(true)}>Invite teacher</Button>
      </div>
      <Paragraph type="secondary">
        Invite teachers by email. They receive a link to set their password and join your school.
      </Paragraph>
      <Card>
        <Table rowKey="id" loading={loading} columns={columns} dataSource={invites} pagination={{ pageSize: 20 }} />
      </Card>

      <Modal title="Invite teacher" open={open} onOk={handleInvite} confirmLoading={submitting}
        onCancel={() => setOpen(false)} okText="Send invite" destroyOnClose>
        <Form form={form} layout="vertical">
          <Form.Item name="email" label="Teacher email"
            rules={[{ required: true, type: 'email', message: 'Valid email required' }]}>
            <Input placeholder="teacher@school.edu" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
