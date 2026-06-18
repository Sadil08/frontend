"use client";

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Table, Button, Modal, Form, Input, message, Card, Typography, Tag } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { schoolClassService } from '@/services/schoolService';
import { SchoolClassDto, SchoolClassCreate } from '@/types/school';

const { Title } = Typography;

export default function SchoolClassesPage() {
  const [classes, setClasses] = useState<SchoolClassDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form] = Form.useForm<SchoolClassCreate & { teacherId?: string }>();

  const fetchClasses = useCallback(async () => {
    setLoading(true);
    try {
      setClasses(await schoolClassService.list());
    } catch {
      /* toast handled by apiClient */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchClasses();
  }, [fetchClasses]);

  const handleCreate = async () => {
    try {
      const values = await form.validateFields();
      setSubmitting(true);
      await schoolClassService.create({
        name: values.name,
        subject: values.subject,
        yearGroup: values.yearGroup,
        teacherId: values.teacherId ? Number(values.teacherId) : null,
      });
      message.success('Class created');
      setOpen(false);
      form.resetFields();
      fetchClasses();
    } catch (e: any) {
      if (e?.errorFields) return;
    } finally {
      setSubmitting(false);
    }
  };

  const columns = [
    {
      title: 'Name',
      dataIndex: 'name',
      key: 'name',
      render: (name: string, r: SchoolClassDto) => <Link href={`/school/classes/${r.id}`}>{name}</Link>,
    },
    { title: 'Subject', dataIndex: 'subject', key: 'subject' },
    { title: 'Year', dataIndex: 'yearGroup', key: 'yearGroup', width: 90 },
    {
      title: 'Join code',
      dataIndex: 'classCode',
      key: 'classCode',
      render: (c: string) => <Tag color="blue">{c}</Tag>,
    },
    {
      title: 'Teachers',
      dataIndex: 'teacherIds',
      key: 'teachers',
      render: (ids: number[]) => (ids?.length ?? 0),
    },
  ];

  return (
    <div className="max-w-6xl mx-auto p-6">
      <div className="flex items-center justify-between mb-4">
        <Title level={3} className="!mb-0">Classes</Title>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setOpen(true)}>New class</Button>
      </div>
      <Card>
        <Table rowKey="id" loading={loading} columns={columns} dataSource={classes} pagination={{ pageSize: 20 }} />
      </Card>

      <Modal title="New class" open={open} onOk={handleCreate} confirmLoading={submitting}
        onCancel={() => setOpen(false)} okText="Create" destroyOnClose>
        <Form form={form} layout="vertical">
          <Form.Item name="name" label="Class name" rules={[{ required: true, message: 'Required' }]}>
            <Input placeholder="Grade 10 - Physics" />
          </Form.Item>
          <Form.Item name="subject" label="Subject"><Input placeholder="Physics" /></Form.Item>
          <Form.Item name="yearGroup" label="Year group"><Input placeholder="G10" /></Form.Item>
          <Form.Item name="teacherId" label="Assign teacher (user id, optional)"
            tooltip="You can also assign teachers from the class page after creation.">
            <Input placeholder="e.g. 42" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
