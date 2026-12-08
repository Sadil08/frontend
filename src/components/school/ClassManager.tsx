"use client";

import React, { useCallback, useEffect, useState } from 'react';
import {
  Card, Typography, Tag, Table, Button, Space, message, Descriptions, Input, Modal, Form, Popconfirm, Select, Empty,
} from 'antd';
import { CheckOutlined, CloseOutlined, CopyOutlined, UserAddOutlined } from '@ant-design/icons';
import { schoolClassService, enrolmentReviewService, schoolTeacherService } from '@/services/schoolService';
import { SchoolClassDto, SchoolEnrolmentDto, SchoolTeacherDto } from '@/types/school';

const { Title } = Typography;

const statusColor: Record<string, string> = {
  PENDING: 'orange', ACTIVE: 'green', REJECTED: 'red', REMOVED: 'default',
};

/**
 * Shared class-management surface used by the SCHOOL_ADMIN (/school) and TEACHER (/teacher)
 * consoles. Teacher roster management (assign/remove teachers) is SCHOOL_ADMIN-only, gated by
 * {@code canManageTeachers}.
 */
export default function ClassManager({ classId, canManageTeachers }: { classId: number; canManageTeachers: boolean }) {
  const [cls, setCls] = useState<SchoolClassDto | null>(null);
  const [enrolments, setEnrolments] = useState<SchoolEnrolmentDto[]>([]);
  const [teachers, setTeachers] = useState<SchoolTeacherDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [enrolOpen, setEnrolOpen] = useState(false);
  const [form] = Form.useForm<{ id: string }>();
  const [enrolForm] = Form.useForm<{ email: string }>();

  const refresh = useCallback(async () => {
    if (!classId) return;
    setLoading(true);
    try {
      const [c, e] = await Promise.all([
        schoolClassService.get(classId),
        enrolmentReviewService.list(classId),
      ]);
      setCls(c);
      setEnrolments(e);
      try { setTeachers(await schoolTeacherService.list()); } catch { /* optional */ }
    } catch {
      /* toast handled by apiClient */
    } finally {
      setLoading(false);
    }
  }, [classId]);

  const teacherById = (id: number) => teachers.find((t) => t.id === id);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const act = async (fn: () => Promise<unknown>, ok: string) => {
    try {
      await fn();
      message.success(ok);
      refresh();
    } catch {
      /* toast handled by apiClient */
    }
  };

  const copyCode = () => {
    if (cls?.classCode) {
      navigator.clipboard?.writeText(cls.classCode);
      message.success('Join code copied');
    }
  };

  const enrolmentColumns = [
    { title: 'Student', key: 'student', render: (_: unknown, r: SchoolEnrolmentDto) => r.studentName || `#${r.studentId}` },
    { title: 'Email', dataIndex: 'studentEmail', key: 'email' },
    {
      title: 'Status', dataIndex: 'status', key: 'status',
      render: (s: string) => <Tag color={statusColor[s]}>{s}</Tag>,
    },
    {
      title: 'Actions', key: 'actions',
      render: (_: unknown, r: SchoolEnrolmentDto) =>
        r.status === 'PENDING' ? (
          <Space>
            <Button size="small" type="primary" icon={<CheckOutlined />}
              onClick={() => act(() => enrolmentReviewService.accept(classId, r.id), 'Accepted')}>Accept</Button>
            <Button size="small" danger icon={<CloseOutlined />}
              onClick={() => act(() => enrolmentReviewService.reject(classId, r.id), 'Rejected')}>Reject</Button>
          </Space>
        ) : null,
    },
  ];

  const teacherColumns = [
    {
      title: 'Teacher', key: 'name',
      render: (_: unknown, t: { id: number }) => {
        const found = teacherById(t.id);
        return found ? `${found.name} (${found.email})` : `User #${t.id}`;
      },
    },
    ...(canManageTeachers ? [{
      title: 'Actions', key: 'a',
      render: (_: unknown, t: { id: number }) => (
        <Popconfirm title="Remove this teacher from the class?"
          onConfirm={() => act(() => schoolClassService.removeTeacher(classId, t.id), 'Teacher removed')}>
          <Button size="small" danger>Remove</Button>
        </Popconfirm>
      ),
    }] : []),
  ];

  return (
    <div className="max-w-6xl mx-auto p-6">
      <Title level={3}>{cls?.name ?? 'Class'}</Title>

      <Card className="mb-4" loading={loading}>
        <Descriptions column={2} size="small">
          <Descriptions.Item label="Subject">{cls?.subject || '—'}</Descriptions.Item>
          <Descriptions.Item label="Year group">{cls?.yearGroup || '—'}</Descriptions.Item>
          <Descriptions.Item label="Join code">
            <Space>
              <Tag color="blue">{cls?.classCode}</Tag>
              <Button size="small" icon={<CopyOutlined />} onClick={copyCode}>Copy</Button>
            </Space>
          </Descriptions.Item>
        </Descriptions>
      </Card>

      <Card title="Teachers" className="mb-4"
        extra={canManageTeachers ? <Button icon={<UserAddOutlined />} onClick={() => setAssignOpen(true)}>Assign teacher</Button> : null}>
        <Table rowKey="id" pagination={false} columns={teacherColumns}
          dataSource={(cls?.teacherIds ?? []).map((id) => ({ id }))} />
      </Card>

      <Card title="Students & join requests"
        extra={<Button icon={<UserAddOutlined />} onClick={() => setEnrolOpen(true)}>Enrol student</Button>}>
        <Table rowKey="id" loading={loading} columns={enrolmentColumns} dataSource={enrolments} pagination={{ pageSize: 20 }} />
      </Card>

      {canManageTeachers && (
        <Modal title="Assign teacher" open={assignOpen} okText="Assign" destroyOnClose
          onCancel={() => setAssignOpen(false)}
          onOk={async () => {
            const v = await form.validateFields();
            await act(() => schoolClassService.assignTeacher(classId, Number(v.id)), 'Teacher assigned');
            setAssignOpen(false); form.resetFields();
          }}>
          <Form form={form} layout="vertical">
            <Form.Item name="id" label="Teacher" rules={[{ required: true, message: 'Pick a teacher' }]}>
              {(() => {
                const assigned = new Set(cls?.teacherIds ?? []);
                const available = teachers.filter((t) => !assigned.has(t.id));
                return available.length === 0 ? (
                  <Empty description={teachers.length === 0
                    ? 'No teachers yet — invite one from the Teachers page first.'
                    : 'All your teachers are already on this class.'} />
                ) : (
                  <Select placeholder="Select a teacher"
                    options={available.map((t) => ({ value: t.id, label: `${t.name} (${t.email})` }))} />
                );
              })()}
            </Form.Item>
          </Form>
        </Modal>
      )}

      <Modal title="Enrol student directly" open={enrolOpen} okText="Enrol" destroyOnClose
        onCancel={() => setEnrolOpen(false)}
        onOk={async () => {
          const v = await enrolForm.validateFields();
          await act(() => enrolmentReviewService.directEnrol(classId, v.email), 'Student enrolled');
          setEnrolOpen(false); enrolForm.resetFields();
        }}>
        <Form form={enrolForm} layout="vertical">
          <Form.Item name="email" label="Student Email" rules={[{ required: true, type: 'email', message: 'Required' }]}>
            <Input placeholder="student@example.com" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
