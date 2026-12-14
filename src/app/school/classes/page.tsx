"use client";

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Button, Modal, Form, Input, message, Card, Typography, Tag, Empty, Spin } from 'antd';
import { PlusOutlined, RightOutlined, TeamOutlined } from '@ant-design/icons';
import { schoolClassService } from '@/services/schoolService';
import { SchoolClassDto, SchoolClassCreate } from '@/types/school';

const { Title, Text } = Typography;

/** A clickable class chip that lifts on hover, mirroring the teacher/student dashboards. */
function ClassChip({ cls }: { cls: SchoolClassDto }) {
  const teacherCount = cls.teacherIds?.length ?? 0;
  return (
    <Link href={`/school/classes/${cls.id}`} className="block">
      <Card
        hoverable
        className="transition-all duration-200 hover:-translate-y-1 hover:shadow-lg cursor-pointer"
        styles={{ body: { padding: 16 } }}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <TeamOutlined className="text-accent" />
              <Text strong className="break-words">{cls.name}</Text>
            </div>
            <div className="mt-2 flex items-center gap-2 flex-wrap">
              {cls.subject && <Text type="secondary" className="text-xs">{cls.subject}</Text>}
              {cls.yearGroup && <Tag>{cls.yearGroup}</Tag>}
              <Tag color="blue">{cls.classCode}</Tag>
              <Text type="secondary" className="text-xs">{teacherCount} teacher{teacherCount === 1 ? '' : 's'}</Text>
            </div>
          </div>
          <RightOutlined className="text-ink-faint" />
        </div>
      </Card>
    </Link>
  );
}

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

  return (
    <div className="max-w-6xl mx-auto p-6">
      <div className="flex items-center justify-between mb-4">
        <Title level={1} className="!mb-0 !text-2xl">Classes</Title>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setOpen(true)}>New class</Button>
      </div>

      {loading ? (
        <div className="flex justify-center py-12"><Spin /></div>
      ) : classes.length === 0 ? (
        <Card><Empty description="No classes yet. Create your first class." /></Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {classes.map((c) => <ClassChip key={c.id} cls={c} />)}
        </div>
      )}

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
