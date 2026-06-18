"use client";

import React, { useState } from 'react';
import { Card, Form, Input, Button, message, Typography, Result } from 'antd';
import { TeamOutlined } from '@ant-design/icons';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { enrolmentService } from '@/services/enrolmentService';
import { EnrolmentStatus } from '@/types/school';
import ProtectedRoute from '@/components/ProtectedRoute';

const { Title, Paragraph } = Typography;

function StudentJoinInner() {
  const { refresh } = useAuth();
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<EnrolmentStatus | null>(null);
  const [form] = Form.useForm<{ classCode: string }>();

  const onFinish = async (values: { classCode: string }) => {
    setLoading(true);
    try {
      const enr = await enrolmentService.join(values.classCode.trim().toUpperCase());
      setStatus(enr.status);
      // Joining a school may have upgraded the role — refresh the server-validated profile.
      await refresh();
    } catch {
      message.error('Invalid class code. Please check and try again.');
    } finally {
      setLoading(false);
    }
  };

  if (status === 'PENDING') {
    return (
      <div className="max-w-lg mx-auto p-6">
        <Result status="info" title="Request sent"
          subTitle="Your request to join the class is awaiting a teacher's approval. You'll get access once it's accepted."
          extra={<Link href="/student"><Button type="primary">Go to my dashboard</Button></Link>} />
      </div>
    );
  }
  if (status === 'ACTIVE') {
    return (
      <div className="max-w-lg mx-auto p-6">
        <Result status="success" title="You're in!"
          subTitle="You've been enrolled in the class."
          extra={<Link href="/student"><Button type="primary">Go to my dashboard</Button></Link>} />
      </div>
    );
  }

  return (
    <div className="max-w-lg mx-auto p-6">
      <Title level={3}><TeamOutlined className="mr-2" />Join a class</Title>
      <Paragraph type="secondary">Enter the class code your teacher gave you.</Paragraph>
      <Card className="shadow rounded-2xl">
        <Form form={form} layout="vertical" onFinish={onFinish} size="large">
          <Form.Item name="classCode" rules={[{ required: true, message: 'Enter the class code' }]}>
            <Input placeholder="e.g. AB12CD" style={{ textTransform: 'uppercase' }} />
          </Form.Item>
          <Form.Item>
            <Button type="primary" htmlType="submit" loading={loading} block>Request to join</Button>
          </Form.Item>
        </Form>
      </Card>
    </div>
  );
}

export default function StudentJoinPage() {
  // A consumer STUDENT joins here and becomes a SCHOOL_STUDENT; both may view this page.
  return (
    <ProtectedRoute allowedRoles={['STUDENT', 'SCHOOL_STUDENT']}>
      <StudentJoinInner />
    </ProtectedRoute>
  );
}
