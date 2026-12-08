"use client";

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Card, Typography, Button, Empty, Tag, Spin } from 'antd';
import { TeamOutlined, RightOutlined, ClockCircleOutlined } from '@ant-design/icons';
import ProtectedRoute from '@/components/ProtectedRoute';
import { useAuth } from '@/context/AuthContext';
import { enrolmentService } from '@/services/enrolmentService';
import { SchoolEnrolmentDto } from '@/types/school';

const { Title, Paragraph, Text } = Typography;

const statusColor: Record<string, string> = {
  PENDING: 'orange', ACTIVE: 'green', REJECTED: 'red', REMOVED: 'default',
};

/** A class "chip": the whole card is clickable when ACTIVE; it lifts on hover for affordance. */
function ClassChip({ enrolment }: { enrolment: SchoolEnrolmentDto }) {
  const title = enrolment.className || `Class #${enrolment.classId}`;
  const active = enrolment.status === 'ACTIVE';

  const inner = (
    <Card
      hoverable={active}
      className={`transition-all duration-200 ${active ? 'hover:-translate-y-1 hover:shadow-lg cursor-pointer' : 'opacity-80'}`}
      styles={{ body: { padding: 16 } }}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <TeamOutlined className="text-primary-600" />
            <Text strong className="truncate">{title}</Text>
          </div>
          <div className="mt-2">
            <Tag color={statusColor[enrolment.status]}>{enrolment.status}</Tag>
            {!active && (
              <Text type="secondary" className="text-xs">
                {enrolment.status === 'PENDING'
                  ? 'Awaiting your teacher’s approval'
                  : 'You don’t have access to this class'}
              </Text>
            )}
          </div>
        </div>
        {active
          ? <RightOutlined className="text-secondary-400" />
          : enrolment.status === 'PENDING' ? <ClockCircleOutlined className="text-orange-400" /> : null}
      </div>
    </Card>
  );

  return active
    ? <Link href={`/student/classes/${enrolment.classId}`} className="block">{inner}</Link>
    : inner;
}

function StudentHome() {
  const { user } = useAuth();
  const [enrolments, setEnrolments] = useState<SchoolEnrolmentDto[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchEnrolments = useCallback(async () => {
    setLoading(true);
    try {
      setEnrolments(await enrolmentService.mine());
    } catch {
      /* toast handled by apiClient */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchEnrolments();
  }, [fetchEnrolments]);

  // Show actionable enrolments only (a REJECTED row that was re-requested reopens as PENDING).
  const visible = enrolments.filter((e) => e.status !== 'REMOVED');

  return (
    <div className="max-w-3xl mx-auto p-6">
      <div className="flex items-center justify-between mb-3">
        <Title level={3} className="!mb-0">Welcome{user?.name ? `, ${user.name}` : ''}</Title>
        <Link href="/student/join"><Button type="primary" icon={<TeamOutlined />}>Join a class</Button></Link>
      </div>
      <Paragraph type="secondary">Your classes and their papers. Pending requests appear here until a teacher approves them.</Paragraph>

      {loading ? (
        <div className="flex justify-center py-12"><Spin /></div>
      ) : visible.length === 0 ? (
        <Card>
          <Empty description="You haven't joined any classes yet.">
            <Link href="/student/join"><Button type="primary">Join a class</Button></Link>
          </Empty>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {visible.map((e) => <ClassChip key={e.id} enrolment={e} />)}
        </div>
      )}
    </div>
  );
}

export default function StudentDashboardPage() {
  // A plain STUDENT (pending, not yet a school member) and a SCHOOL_STUDENT both land here.
  return (
    <ProtectedRoute allowedRoles={['STUDENT', 'SCHOOL_STUDENT']}>
      <StudentHome />
    </ProtectedRoute>
  );
}
