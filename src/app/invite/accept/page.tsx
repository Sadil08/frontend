"use client";

import React, { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Card, Form, Input, Button, message, Typography, Result } from 'antd';
import { LockOutlined, UserOutlined } from '@ant-design/icons';
import Link from 'next/link';
import { acceptInvite } from '@/services/authService';

const { Title, Paragraph } = Typography;

function AcceptInviteInner() {
  const router = useRouter();
  const params = useSearchParams();
  const token = params.get('token') || '';
  const [loading, setLoading] = useState(false);
  const [form] = Form.useForm<{ name: string; password: string }>();

  if (!token) {
    return (
      <Result status="warning" title="Invalid invite link" subTitle="This link is missing its token."
        extra={<Link href="/login"><Button type="primary">Go to login</Button></Link>} />
    );
  }

  const onFinish = async (values: { name: string; password: string }) => {
    setLoading(true);
    try {
      await acceptInvite(token, values.name, values.password);
      message.success('Account ready! Please sign in.');
      router.push('/login');
    } catch {
      message.error('This invite is invalid or has expired.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center bg-gray-50 py-12 px-4">
      <div className="max-w-md w-full">
        <Title level={3} className="text-center">Accept your invitation</Title>
        <Paragraph type="secondary" className="text-center">
          Set your name and password to join your school as a teacher.
        </Paragraph>
        <Card className="shadow-lg rounded-2xl">
          <Form form={form} layout="vertical" onFinish={onFinish} size="large">
            <Form.Item name="name" rules={[{ required: true, message: 'Please enter your name' }]}>
              <Input prefix={<UserOutlined />} placeholder="Full name" />
            </Form.Item>
            <Form.Item name="password" rules={[{ required: true, min: 8, message: 'At least 8 characters' }]}>
              <Input.Password prefix={<LockOutlined />} placeholder="Choose a password" />
            </Form.Item>
            <Form.Item>
              <Button type="primary" htmlType="submit" loading={loading} block>Activate account</Button>
            </Form.Item>
          </Form>
        </Card>
      </div>
    </div>
  );
}

export default function AcceptInvitePage() {
  return (
    <Suspense fallback={<div className="min-h-[60vh] flex items-center justify-center">Loading…</div>}>
      <AcceptInviteInner />
    </Suspense>
  );
}
