"use client";

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Card, Typography, Tag, Empty, Badge, Spin } from 'antd';
import { RightOutlined, TeamOutlined } from '@ant-design/icons';
import { useAuth } from '@/context/AuthContext';
import { schoolClassService, enrolmentReviewService } from '@/services/schoolService';
import { SchoolClassDto } from '@/types/school';

const { Title, Paragraph, Text } = Typography;

/** A clickable class chip that lifts on hover and surfaces the number of pending join requests. */
function ClassChip({ cls, pending }: { cls: SchoolClassDto; pending: number }) {
  return (
    <Link href={`/teacher/classes/${cls.id}`} className="block">
      <Badge count={pending} offset={[-8, 8]} title={`${pending} pending join request(s)`}>
        <Card
          hoverable
          className="transition-all duration-200 hover:-translate-y-1 hover:shadow-lg cursor-pointer"
          styles={{ body: { padding: 16 } }}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <TeamOutlined className="text-primary-600" />
                <Text strong className="truncate">{cls.name}</Text>
              </div>
              <div className="mt-2 flex items-center gap-2 flex-wrap">
                {cls.subject && <Text type="secondary" className="text-xs">{cls.subject}</Text>}
                {cls.yearGroup && <Tag>{cls.yearGroup}</Tag>}
                <Tag color="blue">{cls.classCode}</Tag>
                {pending > 0 && <Tag color="orange">{pending} to review</Tag>}
              </div>
            </div>
            <RightOutlined className="text-secondary-400" />
          </div>
        </Card>
      </Badge>
    </Link>
  );
}

export default function TeacherDashboard() {
  const { user } = useAuth();
  const [classes, setClasses] = useState<SchoolClassDto[]>([]);
  const [pendingByClass, setPendingByClass] = useState<Record<number, number>>({});
  const [loading, setLoading] = useState(false);

  const fetchClasses = useCallback(async () => {
    setLoading(true);
    try {
      const all = await schoolClassService.list();
      // The endpoint returns all classes in the school; show only the ones this teacher teaches.
      const mine = user ? all.filter((c) => (c.teacherIds || []).includes(user.id) || c.teacherId === user.id) : all;
      setClasses(mine);
      // Surface pending join requests per class so teachers know where to act.
      const counts = await Promise.all(mine.map(async (c) => {
        try {
          const pend = await enrolmentReviewService.list(c.id, 'PENDING');
          return [c.id, pend.length] as const;
        } catch {
          return [c.id, 0] as const;
        }
      }));
      setPendingByClass(Object.fromEntries(counts));
    } catch {
      /* toast handled by apiClient */
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchClasses();
  }, [fetchClasses]);

  return (
    <div className="max-w-6xl mx-auto p-6">
      <Title level={3}>My classes</Title>
      <Paragraph type="secondary">Review join requests, enrol students and manage your classes. Click a class to open it.</Paragraph>
      {loading ? (
        <div className="flex justify-center py-12"><Spin /></div>
      ) : classes.length === 0 ? (
        <Card>
          <Empty description="You don't teach any classes yet. Ask your school admin to assign you." />
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {classes.map((c) => <ClassChip key={c.id} cls={c} pending={pendingByClass[c.id] || 0} />)}
        </div>
      )}
    </div>
  );
}
