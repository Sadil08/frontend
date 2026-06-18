"use client";

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Card, Typography, Table, Tag, Empty } from 'antd';
import { useAuth } from '@/context/AuthContext';
import { schoolClassService } from '@/services/schoolService';
import { SchoolClassDto } from '@/types/school';

const { Title, Paragraph } = Typography;

export default function TeacherDashboard() {
  const { user } = useAuth();
  const [classes, setClasses] = useState<SchoolClassDto[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchClasses = useCallback(async () => {
    setLoading(true);
    try {
      const all = await schoolClassService.list();
      // The endpoint returns all classes in the school; show only the ones this teacher teaches.
      const mine = user ? all.filter((c) => (c.teacherIds || []).includes(user.id) || c.teacherId === user.id) : all;
      setClasses(mine);
    } catch {
      /* toast handled by apiClient */
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchClasses();
  }, [fetchClasses]);

  const columns = [
    {
      title: 'Class', dataIndex: 'name', key: 'name',
      render: (name: string, r: SchoolClassDto) => <Link href={`/teacher/classes/${r.id}`}>{name}</Link>,
    },
    { title: 'Subject', dataIndex: 'subject', key: 'subject' },
    { title: 'Year', dataIndex: 'yearGroup', key: 'yearGroup', width: 90 },
    { title: 'Join code', dataIndex: 'classCode', key: 'classCode', render: (c: string) => <Tag color="blue">{c}</Tag> },
  ];

  return (
    <div className="max-w-6xl mx-auto p-6">
      <Title level={3}>My classes</Title>
      <Paragraph type="secondary">Review join requests, enrol students and manage your classes.</Paragraph>
      <Card>
        {classes.length === 0 && !loading ? (
          <Empty description="You don't teach any classes yet. Ask your school admin to assign you." />
        ) : (
          <Table rowKey="id" loading={loading} columns={columns} dataSource={classes} pagination={{ pageSize: 20 }} />
        )}
      </Card>
    </div>
  );
}
