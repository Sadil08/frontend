"use client";

import React, { useCallback, useEffect, useState } from 'react';
import {
  Card, Typography, Tag, Table, Button, Space, message, Modal, Form, Input, Select, InputNumber, DatePicker,
  Descriptions, Drawer, Divider, Spin,
} from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { schoolPaperService, attemptReviewService } from '@/services/schoolPaperService';
import { schoolClassService } from '@/services/schoolService';
import {
  SchoolPaperDto, SchoolQuestionDto, SchoolClassDto, QuestionType, SchoolAttemptReviewDto, AttemptAnswerReviewDto,
} from '@/types/school';

const { Title, Paragraph } = Typography;
const statusColor: Record<string, string> = { DRAFT: 'default', APPROVED: 'blue', ASSIGNED: 'green' };

/** Shared paper authoring + lifecycle surface (SCHOOL_ADMIN and TEACHER). */
export default function PaperDetail({ paperId }: { paperId: number }) {
  const [paper, setPaper] = useState<SchoolPaperDto | null>(null);
  const [questions, setQuestions] = useState<SchoolQuestionDto[]>([]);
  const [classes, setClasses] = useState<SchoolClassDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [attempts, setAttempts] = useState<SchoolAttemptReviewDto[]>([]);
  const [qOpen, setQOpen] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [overrideFor, setOverrideFor] = useState<SchoolAttemptReviewDto | null>(null);
  const [reviewAnswers, setReviewAnswers] = useState<AttemptAnswerReviewDto[]>([]);
  const [reviewLoading, setReviewLoading] = useState(false);
  const [qForm] = Form.useForm();
  const [assignForm] = Form.useForm();
  const [overrideForm] = Form.useForm();

  const openReview = async (r: SchoolAttemptReviewDto) => {
    setOverrideFor(r);
    overrideForm.setFieldsValue({ mark: r.effectiveMark ?? r.aiMark ?? 0, note: '' });
    setReviewLoading(true);
    setReviewAnswers([]);
    try {
      setReviewAnswers(await attemptReviewService.answers(r.id));
    } catch {
      /* toasted */
    } finally {
      setReviewLoading(false);
    }
  };

  const refresh = useCallback(async () => {
    if (!paperId) return;
    setLoading(true);
    try {
      const [p, q] = await Promise.all([schoolPaperService.get(paperId), schoolPaperService.questions(paperId)]);
      setPaper(p);
      setQuestions(q);
      // Submissions only exist once the paper is assigned.
      if (p.status === 'ASSIGNED') {
        try { setAttempts(await attemptReviewService.forPaper(paperId)); } catch { /* toasted */ }
      } else {
        setAttempts([]);
      }
    } catch {
      /* toast handled by apiClient */
    } finally {
      setLoading(false);
    }
  }, [paperId]);

  useEffect(() => {
    refresh();
    schoolClassService.list().then(setClasses).catch(() => setClasses([]));
  }, [refresh]);

  const act = async (fn: () => Promise<unknown>, ok: string) => {
    try { await fn(); message.success(ok); refresh(); } catch { /* toasted */ }
  };

  const status = paper?.status;
  const totalMarks = questions.reduce((s, q) => s + (q.marks || 0), 0);

  const qColumns = [
    { title: '#', key: 'idx', width: 50, render: (_: unknown, __: unknown, i: number) => i + 1 },
    { title: 'Question', dataIndex: 'text', key: 'text' },
    { title: 'Type', dataIndex: 'type', key: 'type', width: 90 },
    { title: 'Marks', dataIndex: 'marks', key: 'marks', width: 80 },
  ];

  return (
    <div className="max-w-5xl mx-auto p-6">
      <div className="flex items-center justify-between mb-3">
        <Title level={3} className="!mb-0">{paper?.name ?? 'Paper'}</Title>
        {status && <Tag color={statusColor[status]}>{status}</Tag>}
      </div>

      <Card className="mb-4" loading={loading}>
        <Descriptions column={2} size="small">
          <Descriptions.Item label="Type">{paper?.type}</Descriptions.Item>
          <Descriptions.Item label="Total marks">{totalMarks}</Descriptions.Item>
          <Descriptions.Item label="Description" span={2}>{paper?.description || '—'}</Descriptions.Item>
          <Descriptions.Item label="Results">{paper?.resultsReleased ? 'Released' : 'Hidden'}</Descriptions.Item>
        </Descriptions>
        <Space className="mt-3">
          {status === 'DRAFT' && (
            <Button type="primary" disabled={questions.length === 0}
              onClick={() => act(() => schoolPaperService.approve(paperId), 'Paper approved')}>
              Approve
            </Button>
          )}
          {status === 'APPROVED' && (
            <Button type="primary" onClick={() => setAssignOpen(true)}>Assign to class</Button>
          )}
          {status === 'ASSIGNED' && !paper?.resultsReleased && (
            <Button onClick={() => act(() => schoolPaperService.releaseResults(paperId), 'Results released')}>
              Release results
            </Button>
          )}
        </Space>
      </Card>

      <Card title={`Questions (${questions.length})`}
        extra={status === 'DRAFT' ? <Button icon={<PlusOutlined />} onClick={() => setQOpen(true)}>Add question</Button> : null}>
        <Table rowKey="id" loading={loading} columns={qColumns} dataSource={questions} pagination={false} />
      </Card>

      {status === 'ASSIGNED' && (
        <Card title={`Submissions (${attempts.length})`} className="mt-4">
          <Table rowKey="id" loading={loading} pagination={{ pageSize: 20 }} dataSource={attempts}
            columns={[
              { title: 'Student', key: 's', render: (_: unknown, r: SchoolAttemptReviewDto) => r.studentName || `#${r.studentId}` },
              { title: 'Status', dataIndex: 'status', key: 'st', width: 130, render: (s: string) => <Tag>{s}</Tag> },
              { title: 'AI mark', dataIndex: 'aiMark', key: 'ai', width: 90, render: (m: number | null) => m ?? '—' },
              { title: 'Override', dataIndex: 'teacherOverrideMark', key: 'ov', width: 90, render: (m: number | null) => m ?? '—' },
              { title: 'Effective', dataIndex: 'effectiveMark', key: 'ef', width: 90, render: (m: number | null) => <strong>{m ?? '—'}</strong> },
              {
                title: 'Action', key: 'a', width: 130,
                render: (_: unknown, r: SchoolAttemptReviewDto) => (
                  <Button size="small" onClick={() => openReview(r)}>Review</Button>
                ),
              },
            ]} />
        </Card>
      )}

      <Drawer width={620} open={!!overrideFor} onClose={() => setOverrideFor(null)}
        title={`Review${overrideFor?.studentName ? ` — ${overrideFor.studentName}` : ''}`}>
        {reviewLoading ? (
          <div className="flex justify-center py-10"><Spin /></div>
        ) : (
          <Space direction="vertical" size="middle" className="w-full">
            {reviewAnswers.map((a, i) => (
              <Card key={a.questionId} size="small"
                title={<>Q{i + 1} {a.maxMarks != null && <Tag>{a.maxMarks} marks</Tag>}
                  {a.aiMark != null && <Tag color="blue">AI: {a.aiMark}</Tag>}</>}>
                <Paragraph className="!mb-1"><strong>Question:</strong> {a.questionText || '—'}</Paragraph>
                {a.imageUrl && (
                  <div className="mb-2">
                    <Typography.Text type="secondary">Handwritten answer:</Typography.Text>
                    <a href={a.imageUrl} target="_blank" rel="noreferrer">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={a.imageUrl} alt="Student handwritten answer"
                        style={{ maxWidth: '100%', maxHeight: 240, display: 'block', border: '1px solid #eee', borderRadius: 6 }} />
                    </a>
                  </div>
                )}
                <Paragraph className="!mb-1">
                  <strong>{a.imageUrl ? 'Extracted answer:' : 'Answer:'}</strong> {a.answerText || <em>(no answer)</em>}
                </Paragraph>
                {a.aiFeedback && <Paragraph type="secondary" className="!mb-1"><strong>AI feedback:</strong> {a.aiFeedback}</Paragraph>}
                {a.markingScheme && <Paragraph type="secondary" className="!mb-0"><strong>Marking scheme:</strong> {a.markingScheme}</Paragraph>}
              </Card>
            ))}
            {reviewAnswers.length === 0 && <Card size="small">No answers recorded.</Card>}

            <Divider className="!my-2" />
            <Title level={5}>Override total mark</Title>
            <Form form={overrideForm} layout="vertical" onFinish={async (v) => {
              if (!overrideFor) return;
              await act(() => attemptReviewService.override(overrideFor.id, v.mark, v.note), 'Mark overridden');
              setOverrideFor(null); overrideForm.resetFields();
            }}>
              <Form.Item name="mark" label={`Mark (out of ${totalMarks || '?'})`} rules={[{ required: true, message: 'Required' }]}>
                <InputNumber min={0} max={totalMarks || 1000} className="w-full" />
              </Form.Item>
              <Form.Item name="note" label="Justification note (required, audit trail)"
                rules={[{ required: true, message: 'A note is required' }]}>
                <Input.TextArea rows={3} />
              </Form.Item>
              <Button type="primary" htmlType="submit">Save override</Button>
            </Form>
          </Space>
        )}
      </Drawer>

      <Modal title="Add question" open={qOpen} okText="Add" destroyOnClose onCancel={() => setQOpen(false)}
        onOk={async () => {
          const v = await qForm.validateFields();
          await act(() => schoolPaperService.addQuestion(paperId, {
            text: v.text, type: v.type as QuestionType, marks: v.marks, correctAnswerText: v.correctAnswerText,
          }), 'Question added');
          setQOpen(false); qForm.resetFields();
        }}>
        <Form form={qForm} layout="vertical" initialValues={{ type: 'ESSAY', marks: 10 }}>
          <Form.Item name="text" label="Question text" rules={[{ required: true, message: 'Required' }]}>
            <Input.TextArea rows={3} />
          </Form.Item>
          <Form.Item name="type" label="Type" rules={[{ required: true }]}>
            <Select options={[{ value: 'ESSAY', label: 'Essay / written' }, { value: 'MCQ', label: 'MCQ' }]} />
          </Form.Item>
          <Form.Item name="marks" label="Marks" rules={[{ required: true }]}>
            <InputNumber min={0} max={1000} className="w-full" />
          </Form.Item>
          <Form.Item name="correctAnswerText" label="Marking scheme / model answer (not shown to students)">
            <Input.TextArea rows={3} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal title="Assign to class" open={assignOpen} okText="Assign" destroyOnClose onCancel={() => setAssignOpen(false)}
        onOk={async () => {
          const v = await assignForm.validateFields();
          const [start, end] = v.window || [];
          await act(() => schoolPaperService.assign(paperId, {
            classId: v.classId,
            examWindowStart: start ? start.toISOString() : undefined,
            examWindowEnd: end ? end.toISOString() : undefined,
            timeLimitMinutes: v.timeLimitMinutes,
          }), 'Paper assigned');
          setAssignOpen(false); assignForm.resetFields();
        }}>
        <Form form={assignForm} layout="vertical">
          <Form.Item name="classId" label="Class" rules={[{ required: true, message: 'Pick a class' }]}>
            <Select placeholder="Select a class"
              options={classes.map((c) => ({ value: c.id, label: `${c.name}${c.subject ? ` (${c.subject})` : ''}` }))} />
          </Form.Item>
          <Form.Item name="window" label="Exam window (optional)">
            <DatePicker.RangePicker showTime className="w-full"
              disabledDate={(d) => !!d && d.valueOf() < dayjs().startOf('day').valueOf()} />
          </Form.Item>
          <Form.Item name="timeLimitMinutes" label="Time limit (minutes, optional)">
            <InputNumber min={1} max={600} className="w-full" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
