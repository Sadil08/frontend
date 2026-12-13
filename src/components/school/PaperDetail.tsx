"use client";

import React, { useCallback, useEffect, useState } from 'react';
import {
  Card, Typography, Tag, Table, Button, Space, message, Modal, Form, Input, Select, InputNumber, DatePicker,
  Descriptions, Drawer, Divider, Spin, Popconfirm, Upload, Radio, Tooltip,
} from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, FileImageOutlined } from '@ant-design/icons';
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
  const [editingQ, setEditingQ] = useState<SchoolQuestionDto | null>(null);
  const [qImageUrl, setQImageUrl] = useState<string | undefined>();
  const [qModelImageUrl, setQModelImageUrl] = useState<string | undefined>();
  const [mcqOptions, setMcqOptions] = useState<{ text: string; correct: boolean }[]>([]);
  const [extracting, setExtracting] = useState<'question' | 'answer' | null>(null);
  const [paperEditOpen, setPaperEditOpen] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [overrideFor, setOverrideFor] = useState<SchoolAttemptReviewDto | null>(null);
  const [reviewAnswers, setReviewAnswers] = useState<AttemptAnswerReviewDto[]>([]);
  const [reviewLoading, setReviewLoading] = useState(false);
  const [qForm] = Form.useForm();
  const [paperForm] = Form.useForm();
  const [assignForm] = Form.useForm();
  const [overrideForm] = Form.useForm();
  const watchedType = Form.useWatch('type', qForm);
  const isMcq = watchedType === 'MCQ';

  // Open the question modal for either adding a new question or editing an existing one.
  const openQuestionModal = (q?: SchoolQuestionDto) => {
    setEditingQ(q ?? null);
    setQImageUrl(q?.imageUrl);
    setQModelImageUrl(q?.modelAnswerImageUrl);
    if (q?.type === 'MCQ' && q.options?.length) {
      setMcqOptions(q.options.map((o) => ({ text: o.text, correct: !!o.correct })));
    } else {
      // Sensible default for a fresh MCQ: two blank options, the first marked correct.
      setMcqOptions([{ text: '', correct: true }, { text: '', correct: false }]);
    }
    if (q) {
      qForm.setFieldsValue({ text: q.text, type: q.type, marks: q.marks, correctAnswerText: q.correctAnswerText });
    } else {
      qForm.resetFields();
    }
    setQOpen(true);
  };

  const closeQuestionModal = () => {
    setQOpen(false); setEditingQ(null); setQImageUrl(undefined); setQModelImageUrl(undefined);
    setMcqOptions([]); qForm.resetFields();
  };

  // MCQ option editor helpers (single-correct, 2-10 options).
  const correctIndex = mcqOptions.findIndex((o) => o.correct);
  const addOption = () => setMcqOptions((o) => (o.length >= 10 ? o : [...o, { text: '', correct: false }]));
  const removeOption = (idx: number) => setMcqOptions((o) => {
    if (o.length <= 2) return o;
    const next = o.filter((_, i) => i !== idx);
    if (!next.some((x) => x.correct)) next[0].correct = true; // keep exactly one correct
    return next;
  });
  const setOptionText = (idx: number, text: string) =>
    setMcqOptions((o) => o.map((x, i) => (i === idx ? { ...x, text } : x)));
  const setCorrect = (idx: number) =>
    setMcqOptions((o) => o.map((x, i) => ({ ...x, correct: i === idx })));

  // Upload a question/model-answer image, store it, and drop the AI-extracted text into the form.
  const extractImage = async (file: File, docType: 'question' | 'answer') => {
    setExtracting(docType);
    try {
      const res = await schoolPaperService.extract(paperId, file, docType);
      if (docType === 'question') {
        setQImageUrl(res.imageUrl);
        if (res.extractedText) qForm.setFieldValue('text', res.extractedText);
      } else {
        setQModelImageUrl(res.imageUrl);
        if (res.extractedText) qForm.setFieldValue('correctAnswerText', res.extractedText);
      }
      message.success('Image uploaded — text extracted. Review and edit before saving.');
    } catch {
      /* toast handled by apiClient */
    } finally {
      setExtracting(null);
    }
    return false; // prevent antd Upload's default POST
  };

  const openPaperEdit = () => {
    paperForm.setFieldsValue({ name: paper?.name, description: paper?.description });
    setPaperEditOpen(true);
  };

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

  // While any submission is still being AI-marked, poll so the teacher sees marks appear.
  const anyMarking = attempts.some((a) => a.aiMarkingStatus === 'PENDING' || a.aiMarkingStatus === 'RUNNING');
  useEffect(() => {
    if (!anyMarking) return;
    const t = setTimeout(() => refresh(), 5000);
    return () => clearTimeout(t);
  }, [anyMarking, attempts, refresh]);

  const status = paper?.status;
  const totalMarks = questions.reduce((s, q) => s + (q.marks || 0), 0);

  const qColumns = [
    { title: '#', key: 'idx', width: 50, render: (_: unknown, __: unknown, i: number) => i + 1 },
    {
      title: 'Question', dataIndex: 'text', key: 'text',
      render: (text: string, q: SchoolQuestionDto) => (
        <Space>
          {q.imageUrl && <FileImageOutlined title="Has question image" className="text-accent" />}
          <span>{text || <em className="text-ink-faint">(image only)</em>}</span>
        </Space>
      ),
    },
    { title: 'Type', dataIndex: 'type', key: 'type', width: 90 },
    { title: 'Marks', dataIndex: 'marks', key: 'marks', width: 80 },
    // Questions are only mutable while the paper is a DRAFT (locked once APPROVED/ASSIGNED).
    ...(status === 'DRAFT' ? [{
      title: 'Actions', key: 'actions', width: 130,
      render: (_: unknown, q: SchoolQuestionDto) => (
        <Space>
          <Button size="small" icon={<EditOutlined />} onClick={() => openQuestionModal(q)} />
          <Popconfirm title="Delete this question?" okText="Delete" okButtonProps={{ danger: true }}
            onConfirm={() => act(() => schoolPaperService.deleteQuestion(paperId, q.id), 'Question deleted')}>
            <Button size="small" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    }] : []),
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
            <Button icon={<EditOutlined />} onClick={openPaperEdit}>Edit details</Button>
          )}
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
        extra={status === 'DRAFT' ? <Button icon={<PlusOutlined />} onClick={() => openQuestionModal()}>Add question</Button> : null}>
        <Table rowKey="id" loading={loading} columns={qColumns} dataSource={questions} pagination={false} />
      </Card>

      {status === 'ASSIGNED' && (
        <Card title={`Submissions (${attempts.length})`} className="mt-4">
          <Table rowKey="id" loading={loading} pagination={{ pageSize: 20 }} dataSource={attempts}
            columns={[
              { title: 'Student', key: 's', render: (_: unknown, r: SchoolAttemptReviewDto) => r.studentName || `#${r.studentId}` },
              { title: 'Status', dataIndex: 'status', key: 'st', width: 130, render: (s: string) => <Tag>{s}</Tag> },
              {
                title: 'AI mark', key: 'ai', width: 130,
                render: (_: unknown, r: SchoolAttemptReviewDto) => {
                  const flag = r.aiFlagged
                    ? <Tooltip title="An answer contained text aimed at the AI marker. Treat the AI marks as unreliable. The student cannot see a mark until you set one in the review drawer."><Tag color="warning">Flagged</Tag></Tooltip>
                    : null;
                  if (r.aiMarkingStatus === 'PENDING' || r.aiMarkingStatus === 'RUNNING') return <>{flag}<Tag color="processing">Marking…</Tag></>;
                  if (r.aiMarkingStatus === 'FAILED') {
                    return <>{flag}<Tooltip title={r.aiMarkingError || 'AI marking failed'}><Tag color="error">Failed</Tag></Tooltip></>;
                  }
                  return <>{flag}{r.aiMark ?? '—'}</>;
                },
              },
              { title: 'Override', dataIndex: 'teacherOverrideMark', key: 'ov', width: 90, render: (m: number | null) => m ?? '—' },
              {
                title: 'Effective', key: 'ef', width: 90,
                // While AI marking is running aiMark only holds the MCQ part, so don't present it as the total.
                render: (_: unknown, r: SchoolAttemptReviewDto) => (
                  <strong>{r.teacherOverrideMark != null ? r.effectiveMark
                    : (r.aiMarkingStatus === 'PENDING' || r.aiMarkingStatus === 'RUNNING') ? '…'
                    : r.aiMarkingStatus === 'FAILED' ? '—' : (r.effectiveMark ?? '—')}</strong>
                ),
              },
              {
                title: 'Action', key: 'a', width: 190,
                render: (_: unknown, r: SchoolAttemptReviewDto) => (
                  <Space>
                    <Button size="small" onClick={() => openReview(r)}>Review</Button>
                    {r.aiMarkingStatus === 'FAILED' && (
                      <Button size="small" onClick={() => act(() => attemptReviewService.retryAiMarking(r.id), 'AI marking restarted')}>
                        Retry AI
                      </Button>
                    )}
                  </Space>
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
                        style={{ maxWidth: '100%', maxHeight: 240, display: 'block', border: '1px solid rgb(var(--c-line))', borderRadius: 6 }} />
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

      <Modal title={editingQ ? 'Edit question' : 'Add question'} open={qOpen} okText={editingQ ? 'Save' : 'Add'}
        destroyOnClose onCancel={closeQuestionModal}
        onOk={async () => {
          const v = await qForm.validateFields();
          if (!v.text?.trim() && !qImageUrl) {
            message.error('Add question text or a question image.');
            return;
          }
          const mcq = v.type === 'MCQ';
          if (mcq) {
            if (mcqOptions.some((o) => !o.text.trim())) { message.error('Every option needs text.'); return; }
            if (mcqOptions.length < 2 || mcqOptions.length > 10) { message.error('Provide 2–10 options.'); return; }
            if (correctIndex < 0) { message.error('Mark one option as correct.'); return; }
          }
          const body = {
            text: v.text || '', type: v.type as QuestionType, marks: v.marks,
            correctAnswerText: mcq ? undefined : v.correctAnswerText,
            imageUrl: qImageUrl ?? '', modelAnswerImageUrl: mcq ? '' : (qModelImageUrl ?? ''),
            options: mcq ? mcqOptions.map((o) => ({ text: o.text.trim(), correct: o.correct })) : undefined,
          };
          await act(() => editingQ
            ? schoolPaperService.updateQuestion(paperId, editingQ.id, body)
            : schoolPaperService.addQuestion(paperId, body), editingQ ? 'Question updated' : 'Question added');
          closeQuestionModal();
        }}>
        <Form form={qForm} layout="vertical" initialValues={{ type: 'ESSAY', marks: 10 }}>
          <Form.Item label="Question image (optional — AI extracts the text)">
            <Space direction="vertical" className="w-full">
              <Upload accept="image/*" maxCount={1} showUploadList={false}
                beforeUpload={(file) => extractImage(file as unknown as File, 'question')}>
                <Button icon={<FileImageOutlined />} loading={extracting === 'question'}>
                  {qImageUrl ? 'Replace question image' : 'Upload question image'}
                </Button>
              </Upload>
              {qImageUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={qImageUrl} alt="Question" style={{ maxHeight: 160, borderRadius: 6, border: '1px solid rgb(var(--c-line))' }} />
              )}
            </Space>
          </Form.Item>
          <Form.Item name="text" label="Question text"
            tooltip="Auto-filled from the image when you upload one. You can edit it.">
            <Input.TextArea rows={3} placeholder="Type the question, or upload an image above to extract it" />
          </Form.Item>
          <Form.Item name="type" label="Type" rules={[{ required: true }]}>
            <Select options={[{ value: 'ESSAY', label: 'Essay / written' }, { value: 'MCQ', label: 'MCQ' }]} />
          </Form.Item>
          <Form.Item name="marks" label="Marks" rules={[{ required: true }]}>
            <InputNumber min={0} max={1000} className="w-full" />
          </Form.Item>

          {isMcq ? (
            <Form.Item label="Options — select the one correct answer (2–10)" required>
              <Radio.Group value={correctIndex} onChange={(e) => setCorrect(e.target.value)} className="w-full">
                <Space direction="vertical" className="w-full">
                  {mcqOptions.map((opt, idx) => (
                    <Space key={idx} align="center">
                      <Radio value={idx} />
                      <Input value={opt.text} style={{ width: 360 }}
                        placeholder={`Option ${String.fromCharCode(65 + idx)}`}
                        onChange={(e) => setOptionText(idx, e.target.value)} />
                      <Button type="text" danger icon={<DeleteOutlined />}
                        disabled={mcqOptions.length <= 2} onClick={() => removeOption(idx)} />
                    </Space>
                  ))}
                </Space>
              </Radio.Group>
              <Button type="dashed" className="mt-2" icon={<PlusOutlined />}
                disabled={mcqOptions.length >= 10} onClick={addOption}>Add option</Button>
            </Form.Item>
          ) : (
            <>
              <Form.Item name="correctAnswerText" label="Marking scheme / model answer (not shown to students)">
                <Input.TextArea rows={3} />
              </Form.Item>
              <Form.Item label="Model answer image (optional — AI extracts it; never shown to students)">
                <Space direction="vertical" className="w-full">
                  <Upload accept="image/*" maxCount={1} showUploadList={false}
                    beforeUpload={(file) => extractImage(file as unknown as File, 'answer')}>
                    <Button icon={<FileImageOutlined />} loading={extracting === 'answer'}>
                      {qModelImageUrl ? 'Replace model answer image' : 'Upload model answer image'}
                    </Button>
                  </Upload>
                  {qModelImageUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={qModelImageUrl} alt="Model answer" style={{ maxHeight: 160, borderRadius: 6, border: '1px solid rgb(var(--c-line))' }} />
                  )}
                </Space>
              </Form.Item>
            </>
          )}
        </Form>
      </Modal>

      <Modal title="Edit paper details" open={paperEditOpen} okText="Save" destroyOnClose
        onCancel={() => setPaperEditOpen(false)}
        onOk={async () => {
          const v = await paperForm.validateFields();
          await act(() => schoolPaperService.update(paperId, { name: v.name, description: v.description }), 'Paper updated');
          setPaperEditOpen(false);
        }}>
        <Form form={paperForm} layout="vertical">
          <Form.Item name="name" label="Paper name" rules={[{ required: true, message: 'Required' }]}>
            <Input placeholder="e.g. Mid-term Physics" />
          </Form.Item>
          <Form.Item name="description" label="Description">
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
