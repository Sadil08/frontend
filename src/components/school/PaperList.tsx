"use client";

import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Card, Typography, Table, Button, Tag, Modal, Form, Input, Select, message } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { schoolPaperService } from '@/services/schoolPaperService';
import { SchoolPaperDto, PaperType } from '@/types/school';

const { Title } = Typography;

const statusColor: Record<string, string> = { DRAFT: 'default', APPROVED: 'blue', ASSIGNED: 'green' };

/** Shared paper list + create, used by the SCHOOL_ADMIN and TEACHER consoles. */
export default function PaperList({ basePath }: { basePath: string }) {
  const router = useRouter();
  const [papers, setPapers] = useState<SchoolPaperDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form] = Form.useForm<{ name: string; description?: string; type: PaperType }>();

  const fetchPapers = useCallback(async () => {
    setLoading(true);
    try {
      setPapers(await schoolPaperService.list());
    } catch {
      /* toast handled by apiClient */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPapers();
  }, [fetchPapers]);

  const handleCreate = async () => {
    try {
      const v = await form.validateFields();
      setSubmitting(true);
      const created = await schoolPaperService.create({ name: v.name, description: v.description, type: v.type });
      message.success('Paper created — now add your questions');
      setOpen(false);
      form.resetFields();
      // Drop the teacher straight onto the paper so it's obvious where questions are added.
      router.push(`${basePath}/${created.id}`);
    } catch (e: any) {
      if (e?.errorFields) return;
    } finally {
      setSubmitting(false);
    }
  };

  const columns = [
    {
      title: 'Name', dataIndex: 'name', key: 'name',
      render: (name: string) => <span className="text-accent font-medium">{name}</span>,
    },
    { title: 'Type', dataIndex: 'type', key: 'type', width: 100 },
    {
      title: 'Status', dataIndex: 'status', key: 'status', width: 130,
      render: (s: string) => <Tag color={statusColor[s]}>{s}</Tag>,
    },
    {
      title: 'Results', dataIndex: 'resultsReleased', key: 'rr', width: 110,
      render: (r: boolean) => (r ? <Tag color="green">Released</Tag> : <Tag>Hidden</Tag>),
    },
  ];

  return (
    <div className="max-w-6xl mx-auto p-6">
      <div className="flex items-center justify-between mb-4">
        <Title level={1} className="!mb-0 !text-2xl">Papers</Title>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setOpen(true)}>New paper</Button>
      </div>
      <Card>
        <Table rowKey="id" loading={loading} columns={columns} dataSource={papers} pagination={{ pageSize: 20 }}
          rowClassName={() => 'cursor-pointer'}
          onRow={(r) => ({ onClick: () => router.push(`${basePath}/${r.id}`) })} />
      </Card>

      <Modal title="New paper" open={open} onOk={handleCreate} confirmLoading={submitting}
        onCancel={() => setOpen(false)} okText="Create" destroyOnClose>
        <Form form={form} layout="vertical" initialValues={{ type: 'ESSAY' }}>
          <Form.Item name="name" label="Paper name" rules={[{ required: true, message: 'Required' }]}>
            <Input placeholder="End-of-term Physics test" />
          </Form.Item>
          <Form.Item name="description" label="Description">
            <Input.TextArea rows={2} />
          </Form.Item>
          <Form.Item name="type" label="Type" rules={[{ required: true }]}>
            <Select options={[
              { value: 'ESSAY', label: 'Essay / written' },
              { value: 'MCQ', label: 'MCQ' },
              { value: 'MIXED', label: 'Mixed' },
            ]} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
