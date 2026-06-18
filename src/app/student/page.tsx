"use client";

import React from 'react';
import Link from 'next/link';
import { Card, Typography, Button, Space } from 'antd';
import { TeamOutlined } from '@ant-design/icons';
import ProtectedRoute from '@/components/ProtectedRoute';
import { useAuth } from '@/context/AuthContext';

const { Title, Paragraph } = Typography;

function StudentHome() {
  const { user } = useAuth();
  return (
    <div className="max-w-3xl mx-auto p-6">
      <Title level={3}>Welcome{user?.name ? `, ${user.name}` : ''}</Title>
      <Paragraph type="secondary">
        Join a class with the code your teacher shared. Once a teacher approves your request,
        your assigned papers will appear here.
      </Paragraph>
      <Card>
        <Space direction="vertical" size="middle">
          <Paragraph className="!mb-0">Have a class code?</Paragraph>
          <Link href="/student/join">
            <Button type="primary" icon={<TeamOutlined />}>Join a class</Button>
          </Link>
        </Space>
      </Card>
    </div>
  );
}

export default function StudentDashboardPage() {
  return (
    <ProtectedRoute allowedRoles="SCHOOL_STUDENT">
      <StudentHome />
    </ProtectedRoute>
  );
}
