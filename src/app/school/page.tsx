"use client";

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Card, Col, Row, Statistic, Typography } from 'antd';
import { TeamOutlined, ReadOutlined, UserAddOutlined } from '@ant-design/icons';
import { schoolClassService, schoolInviteService } from '@/services/schoolService';

const { Title, Paragraph } = Typography;

export default function SchoolDashboard() {
  const [classCount, setClassCount] = useState<number | null>(null);
  const [inviteCount, setInviteCount] = useState<number | null>(null);

  useEffect(() => {
    schoolClassService.list().then((c) => setClassCount(c.length)).catch(() => setClassCount(null));
    schoolInviteService.list().then((i) => setInviteCount(i.length)).catch(() => setInviteCount(null));
  }, []);

  return (
    <div className="max-w-6xl mx-auto p-6">
      <Title level={3}>School administration</Title>
      <Paragraph type="secondary">Manage your classes, teachers and papers.</Paragraph>
      <Row gutter={16}>
        <Col xs={24} sm={8}>
          <Link href="/school/classes">
            <Card hoverable>
              <Statistic title="Classes" value={classCount ?? '—'} prefix={<ReadOutlined />} />
            </Card>
          </Link>
        </Col>
        <Col xs={24} sm={8}>
          <Link href="/school/teachers">
            <Card hoverable>
              <Statistic title="Teacher invites" value={inviteCount ?? '—'} prefix={<UserAddOutlined />} />
            </Card>
          </Link>
        </Col>
        <Col xs={24} sm={8}>
          <Card>
            <Statistic title="Papers" value="Coming soon" prefix={<TeamOutlined />} />
          </Card>
        </Col>
      </Row>
    </div>
  );
}
