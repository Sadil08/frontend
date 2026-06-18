"use client";

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Card, Typography, Button, Empty, List, Tag } from 'antd';
import { TeamOutlined } from '@ant-design/icons';
import ProtectedRoute from '@/components/ProtectedRoute';
import { useAuth } from '@/context/AuthContext';
import { studentSchoolService } from '@/services/studentSchoolService';
import { SchoolClassDto } from '@/types/school';

const { Title, Paragraph } = Typography;

function StudentHome() {
  const { user } = useAuth();
  const [classes, setClasses] = useState<SchoolClassDto[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchClasses = useCallback(async () => {
    setLoading(true);
    try {
      setClasses(await studentSchoolService.myClasses());
    } catch {
      /* toast handled by apiClient */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchClasses();
  }, [fetchClasses]);

  return (
    <div className="max-w-3xl mx-auto p-6">
      <div className="flex items-center justify-between mb-3">
        <Title level={3} className="!mb-0">Welcome{user?.name ? `, ${user.name}` : ''}</Title>
        <Link href="/student/join"><Button type="primary" icon={<TeamOutlined />}>Join a class</Button></Link>
      </div>
      <Paragraph type="secondary">Your classes and their papers.</Paragraph>
      <Card loading={loading}>
        {classes.length === 0 && !loading ? (
          <Empty description="You haven't joined any classes yet.">
            <Link href="/student/join"><Button type="primary">Join a class</Button></Link>
          </Empty>
        ) : (
          <List
            dataSource={classes}
            renderItem={(c) => (
              <List.Item actions={[<Link key="open" href={`/student/classes/${c.id}`}>View papers</Link>]}>
                <List.Item.Meta
                  title={<Link href={`/student/classes/${c.id}`}>{c.name}</Link>}
                  description={<>{c.subject} {c.yearGroup && <Tag>{c.yearGroup}</Tag>}</>}
                />
              </List.Item>
            )}
          />
        )}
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
