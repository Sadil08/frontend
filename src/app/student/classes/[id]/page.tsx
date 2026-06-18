"use client";

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Card, Typography, List, Button, Tag, Empty } from 'antd';
import ProtectedRoute from '@/components/ProtectedRoute';
import { studentSchoolService } from '@/services/studentSchoolService';
import { SchoolPaperDto } from '@/types/school';

const { Title, Paragraph } = Typography;

function ClassPapers() {
  const params = useParams();
  const classId = Number(params?.id);
  const [papers, setPapers] = useState<SchoolPaperDto[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchPapers = useCallback(async () => {
    if (!classId) return;
    setLoading(true);
    try {
      setPapers(await studentSchoolService.assignedPapers(classId));
    } catch {
      /* toast handled by apiClient */
    } finally {
      setLoading(false);
    }
  }, [classId]);

  useEffect(() => {
    fetchPapers();
  }, [fetchPapers]);

  return (
    <div className="max-w-3xl mx-auto p-6">
      <Title level={3}>Assigned papers</Title>
      <Paragraph type="secondary">Papers your teacher has assigned to this class.</Paragraph>
      <Card loading={loading}>
        {papers.length === 0 && !loading ? (
          <Empty description="No papers assigned yet." />
        ) : (
          <List
            dataSource={papers}
            renderItem={(p) => (
              <List.Item actions={[
                <Link key="attempt" href={`/student/papers/${p.id}/attempt`}><Button type="primary">Open</Button></Link>,
              ]}>
                <List.Item.Meta
                  title={<>{p.name} {p.resultsReleased && <Tag color="green">Results out</Tag>}</>}
                  description={<>{p.type} {p.timeLimitMinutes ? <Tag>{p.timeLimitMinutes} min</Tag> : null}</>}
                />
              </List.Item>
            )}
          />
        )}
      </Card>
    </div>
  );
}

export default function StudentClassPapersPage() {
  return (
    <ProtectedRoute allowedRoles="SCHOOL_STUDENT">
      <ClassPapers />
    </ProtectedRoute>
  );
}
