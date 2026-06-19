"use client";

import React, { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Card, Form, Input, Button, message, Typography } from 'antd';
import { LockOutlined, MailOutlined, NumberOutlined } from '@ant-design/icons';
import Link from 'next/link';
import { resetPassword, login as apiLogin } from '@/services/authService';
import { useAuth } from '@/context/AuthContext';
import { roleHome } from '@/utils/roles';

const { Title, Paragraph } = Typography;

function SetPasswordInner() {
  const router = useRouter();
  const params = useSearchParams();
  const { login: setAuth } = useAuth();
  const [loading, setLoading] = useState(false);
  const [form] = Form.useForm<{ email: string; otp: string; password: string }>();

  const onFinish = async (values: { email: string; otp: string; password: string }) => {
    setLoading(true);
    try {
      // Use the emailed OTP to set the password...
      await resetPassword(values.email, values.otp, values.password);
      // ...then sign in straight away for a seamless activation.
      const jwt = await apiLogin(values.email, values.password);
      const authUser = await setAuth(jwt.token);
      message.success('Account activated — welcome!');
      router.push(roleHome(authUser?.role));
    } catch {
      message.error('Could not activate. Check your email and OTP (it may have expired).');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center bg-gray-50 py-12 px-4">
      <div className="max-w-md w-full">
        <Title level={3} className="text-center">Activate your account</Title>
        <Paragraph type="secondary" className="text-center">
          Enter the one-time code from your email and choose a password. This is for first-time
          sign-in (school admins &amp; teachers) or after a password reset.
        </Paragraph>
        <Card className="shadow-lg rounded-2xl">
          <Form form={form} layout="vertical" size="large" onFinish={onFinish}
            initialValues={{ email: params.get('email') || '' }}>
            <Form.Item name="email" rules={[{ required: true, type: 'email', message: 'Enter your email' }]}>
              <Input prefix={<MailOutlined />} placeholder="Email address" />
            </Form.Item>
            <Form.Item name="otp" rules={[{ required: true, message: 'Enter the code from your email' }]}>
              <Input prefix={<NumberOutlined />} placeholder="One-time code (OTP)" />
            </Form.Item>
            <Form.Item name="password" rules={[{ required: true, min: 8, message: 'At least 8 characters' }]}>
              <Input.Password prefix={<LockOutlined />} placeholder="Choose a password" />
            </Form.Item>
            <Form.Item>
              <Button type="primary" htmlType="submit" loading={loading} block>Activate &amp; sign in</Button>
            </Form.Item>
          </Form>
          <div className="text-center">
            <Link href="/forgot-password" className="text-sm text-primary-600">Need a new code?</Link>
          </div>
        </Card>
      </div>
    </div>
  );
}

export default function SetPasswordPage() {
  return (
    <Suspense fallback={<div className="min-h-[60vh] flex items-center justify-center">Loading…</div>}>
      <SetPasswordInner />
    </Suspense>
  );
}
