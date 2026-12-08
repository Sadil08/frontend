"use client";

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Card, Typography, Input, Button, message, Result, Spin, Space, Tag, Modal, Alert, Statistic, Upload, Radio } from 'antd';
import { UploadOutlined } from '@ant-design/icons';
import ProtectedRoute from '@/components/ProtectedRoute';
import { studentSchoolService } from '@/services/studentSchoolService';
import { SchoolQuestionDto, SchoolAttemptDto, StudentAttemptResultDto, SchoolPaperDto } from '@/types/school';

const { Title, Paragraph } = Typography;

/** Earliest hard deadline: exam-window end and/or (attempt start + time limit). */
function computeDeadline(paper: SchoolPaperDto, attempt: SchoolAttemptDto): number | null {
  const limits: number[] = [];
  if (paper.examWindowEnd) limits.push(new Date(paper.examWindowEnd).getTime());
  if (paper.timeLimitMinutes && attempt.startedAt) {
    limits.push(new Date(attempt.startedAt).getTime() + paper.timeLimitMinutes * 60_000);
  }
  return limits.length ? Math.min(...limits) : null;
}

function AttemptInner() {
  const params = useParams();
  const router = useRouter();
  const paperId = Number(params?.id);

  const [loading, setLoading] = useState(true);
  const [paper, setPaper] = useState<SchoolPaperDto | null>(null);
  const [questions, setQuestions] = useState<SchoolQuestionDto[]>([]);
  const [attempt, setAttempt] = useState<SchoolAttemptDto | null>(null);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [mcqAnswers, setMcqAnswers] = useState<Record<number, number>>({}); // questionId -> selected optionId
  const [result, setResult] = useState<StudentAttemptResultDto | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingQ, setUploadingQ] = useState<number | null>(null);
  const [notOpen, setNotOpen] = useState<string | null>(null);
  const [remainingMs, setRemainingMs] = useState<number | null>(null);
  const deadlineRef = useRef<number | null>(null);
  const submitRef = useRef<(auto?: boolean) => Promise<void>>();

  const load = useCallback(async () => {
    if (!paperId) return;
    setLoading(true);
    try {
      const p = await studentSchoolService.paper(paperId);
      setPaper(p);
      // Window gating (the backend also enforces this; this is the UX).
      const now = Date.now();
      if (p.examWindowStart && now < new Date(p.examWindowStart).getTime()) {
        setNotOpen(`This paper opens at ${new Date(p.examWindowStart).toLocaleString()}.`);
        return;
      }
      if (p.examWindowEnd && now > new Date(p.examWindowEnd).getTime()) {
        // The window is closed, but a student who already submitted must still reach their result.
        const done = await studentSchoolService.start(paperId).catch(() => null);
        if (done && done.status && done.status !== 'IN_PROGRESS') {
          setAttempt(done);
          setResult(await studentSchoolService.result(done.id));
          return;
        }
        setNotOpen('The exam window for this paper has closed.');
        return;
      }
      const att = await studentSchoolService.start(paperId);
      setAttempt(att);
      if (att.status && att.status !== 'IN_PROGRESS') {
        setResult(await studentSchoolService.result(att.id));
      } else {
        setQuestions(await studentSchoolService.questions(paperId));
        deadlineRef.current = computeDeadline(p, att);
      }
    } catch {
      /* access errors toasted by apiClient */
    } finally {
      setLoading(false);
    }
  }, [paperId]);

  useEffect(() => {
    load();
  }, [load]);

  const submit = useCallback(async (auto = false) => {
    if (!attempt) return;
    setSubmitting(true);
    try {
      for (const q of questions) {
        if (q.type === 'MCQ') {
          const optId = mcqAnswers[q.id];
          if (optId != null) {
            await studentSchoolService.answer(attempt.id, q.id, '', optId);
          }
        } else {
          const text = answers[q.id];
          if (text && text.trim()) {
            await studentSchoolService.answer(attempt.id, q.id, text);
          }
        }
      }
      const submitted = await studentSchoolService.submit(attempt.id);
      message[auto ? 'warning' : 'success'](auto ? 'Time is up — your answers were submitted.' : 'Submitted!');
      setAttempt(submitted);
      setResult(await studentSchoolService.result(submitted.id));
    } catch {
      /* toasted */
    } finally {
      setSubmitting(false);
    }
  }, [attempt, questions, answers, mcqAnswers]);

  // keep a ref so the countdown can trigger auto-submit without re-subscribing
  submitRef.current = submit;

  // Countdown + auto-submit on expiry.
  useEffect(() => {
    if (result || notOpen || deadlineRef.current == null) return;
    const tick = () => {
      const left = (deadlineRef.current as number) - Date.now();
      setRemainingMs(left);
      if (left <= 0) {
        clearInterval(timer);
        submitRef.current?.(true);
      }
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [result, notOpen, loading]);

  const uploadImage = async (questionId: number, file: File) => {
    if (!attempt) return false;
    setUploadingQ(questionId);
    try {
      const res = await studentSchoolService.answerImage(attempt.id, questionId, file);
      setAnswers((a) => ({ ...a, [questionId]: res.extractedText || '' }));
      message.success('Text extracted from your image — review and edit if needed.');
    } catch {
      /* toasted by apiClient */
    } finally {
      setUploadingQ(null);
    }
    return false; // stop antd's default upload
  };

  const confirmSubmit = () => {
    Modal.confirm({
      title: 'Submit your answers?',
      content: 'You will not be able to change them after submitting.',
      okText: 'Submit',
      onOk: () => submit(false),
    });
  };

  // Written answers are AI-marked in the background: refresh the result until it settles.
  const markingPending = result?.aiMarkingStatus === 'PENDING' || result?.aiMarkingStatus === 'RUNNING';
  const resultAttemptId = result?.attemptId;
  useEffect(() => {
    if (!markingPending || !resultAttemptId) return;
    const t = setTimeout(async () => {
      try { setResult(await studentSchoolService.result(resultAttemptId)); } catch { /* toasted */ }
    }, 5000);
    return () => clearTimeout(t);
  }, [markingPending, resultAttemptId, result]);

  if (loading) {
    return <div className="min-h-[50vh] flex items-center justify-center"><Spin size="large" /></div>;
  }

  if (notOpen) {
    return (
      <div className="max-w-2xl mx-auto p-6">
        <Result status="info" title="Not available" subTitle={notOpen}
          extra={<Button type="primary" onClick={() => router.push('/student')}>Back to dashboard</Button>} />
      </div>
    );
  }

  if (result) {
    return (
      <div className="max-w-3xl mx-auto p-6">
        <Result
          status={result.released ? 'success' : 'info'}
          title={result.released
            ? (result.mark != null
              ? `Your mark: ${result.mark}${result.totalMarks != null ? ` / ${result.totalMarks}` : ''}`
              : (result.reviewPending ? 'Results released — your teacher is reviewing your paper' : 'Results released — your mark is not ready yet'))
            : 'Submitted'}
          subTitle={result.released
            ? (result.mark != null ? 'Your teacher has released the results.' : (result.reviewPending ? 'Your mark will appear here as soon as your teacher has checked it.' : 'Your written answers are still being marked.'))
            : 'Your answers were submitted. Results will appear once your teacher releases them.'}
          extra={<Button type="primary" onClick={() => router.push('/student')}>Back to dashboard</Button>}
        />

        {(result.aiMarkingStatus === 'PENDING' || result.aiMarkingStatus === 'RUNNING') && (
          <Alert type="info" showIcon className="mb-4" message="Marking your written answers…"
            description="This usually takes under a minute. This page updates automatically." />
        )}
        {result.aiMarkingStatus === 'FAILED' && (
          <Alert type="warning" showIcon className="mb-4" message="Automatic marking of your written answers is delayed"
            description="Your teacher has been given a way to mark them. Your submission is safe." />
        )}
        {result.released && result.overallFeedback && (
          <Card size="small" title="Overall feedback" className="mb-4">
            <Paragraph className="!mb-0" style={{ whiteSpace: 'pre-wrap' }}>{result.overallFeedback}</Paragraph>
          </Card>
        )}

        {result.released && result.answers && result.answers.length > 0 && (
          <Space direction="vertical" size="middle" className="w-full mt-4">
            <Title level={4}>Question breakdown</Title>
            {result.answers.map((a, i) => {
              const correctMcq = a.type === 'MCQ'
                ? (a.options || []).find((o) => o.correct)
                : undefined;
              const gotItRight = a.maxMarks != null && a.marksAwarded === a.maxMarks;
              return (
                <Card key={a.questionId} size="small"
                  title={<Space>
                    <span>Question {i + 1}</span>
                    <Tag color={gotItRight ? 'green' : (a.marksAwarded ? 'orange' : 'red')}>
                      {a.marksAwarded ?? 0}{a.maxMarks != null ? ` / ${a.maxMarks}` : ''} marks
                    </Tag>
                  </Space>}>
                  {a.questionText && <Paragraph className="!mb-2">{a.questionText}</Paragraph>}

                  {a.type === 'MCQ' ? (
                    <Space direction="vertical" className="w-full">
                      {(a.options || []).map((o) => (
                        <div key={o.id}>
                          <Tag color={o.correct ? 'green' : (o.selected ? 'red' : 'default')}>
                            {o.keyLabel ? `${o.keyLabel}. ` : ''}{o.text}
                          </Tag>
                          {o.selected && <Typography.Text type="secondary"> — your answer</Typography.Text>}
                          {o.correct && !o.selected && <Typography.Text type="secondary"> — correct answer</Typography.Text>}
                        </div>
                      ))}
                    </Space>
                  ) : (
                    <>
                      <Paragraph className="!mb-1">
                        <strong>Your answer:</strong> {a.answerText || <em>(no answer)</em>}
                      </Paragraph>
                      {a.imageUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={a.imageUrl} alt="Your answer" style={{ maxHeight: 200, borderRadius: 6, border: '1px solid #eee', marginBottom: 8 }} />
                      )}
                      {a.aiFeedback && <Paragraph type="secondary" className="!mb-1"><strong>Feedback:</strong> {a.aiFeedback}</Paragraph>}
                      {a.correctAnswerText && <Paragraph type="secondary" className="!mb-1"><strong>Model answer:</strong> {a.correctAnswerText}</Paragraph>}
                      {a.modelAnswerImageUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={a.modelAnswerImageUrl} alt="Model answer" style={{ maxHeight: 200, borderRadius: 6, border: '1px solid #eee' }} />
                      )}
                    </>
                  )}
                </Card>
              );
            })}
          </Space>
        )}
      </div>
    );
  }

  const mins = remainingMs != null ? Math.max(0, Math.floor(remainingMs / 60000)) : null;
  const secs = remainingMs != null ? Math.max(0, Math.floor((remainingMs % 60000) / 1000)) : null;
  const lowTime = remainingMs != null && remainingMs < 60_000;

  return (
    <div className="max-w-3xl mx-auto p-6">
      <div className="flex items-center justify-between mb-2">
        <Title level={3} className="!mb-0">{paper?.name ?? 'Attempt paper'}</Title>
        {remainingMs != null && (
          <Statistic
            title="Time left"
            value={`${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`}
            valueStyle={{ color: lowTime ? '#cf1322' : undefined, fontVariantNumeric: 'tabular-nums' }}
          />
        )}
      </div>
      {remainingMs != null && (
        <Alert type={lowTime ? 'error' : 'info'} showIcon className="mb-3"
          message={lowTime ? 'Less than a minute left — your work will auto-submit when time runs out.'
            : 'Answers auto-submit when the timer reaches zero.'} />
      )}
      <Paragraph type="secondary">Answer each question, then submit.</Paragraph>
      <Space direction="vertical" size="large" className="w-full">
        {questions.map((q, i) => (
          <Card key={q.id} title={<>Question {i + 1} {q.marks ? <Tag>{q.marks} marks</Tag> : null}</>}>
            {q.imageUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={q.imageUrl} alt={`Question ${i + 1}`}
                style={{ maxWidth: '100%', maxHeight: 320, marginBottom: 12, borderRadius: 6, border: '1px solid #eee' }} />
            )}
            {q.text && <Paragraph>{q.text}</Paragraph>}
            {q.type === 'MCQ' ? (
              <Radio.Group value={mcqAnswers[q.id]}
                onChange={(e) => setMcqAnswers((m) => ({ ...m, [q.id]: e.target.value }))}>
                <Space direction="vertical">
                  {(q.options || []).map((opt) => (
                    <Radio key={opt.id} value={opt.id}>
                      {opt.keyLabel ? `${opt.keyLabel}. ` : ''}{opt.text}
                    </Radio>
                  ))}
                </Space>
              </Radio.Group>
            ) : (
              <>
                <Space className="mb-2">
                  <Upload accept="image/*" showUploadList={false} maxCount={1}
                    beforeUpload={(file) => uploadImage(q.id, file as File)}>
                    <Button icon={<UploadOutlined />} loading={uploadingQ === q.id} size="small">
                      Upload handwritten answer
                    </Button>
                  </Upload>
                  <Typography.Text type="secondary">We&apos;ll read your handwriting — edit the text if needed.</Typography.Text>
                </Space>
                <Input.TextArea rows={5} placeholder="Type your answer, or upload a photo above…" value={answers[q.id] || ''}
                  onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value }))} />
              </>
            )}
          </Card>
        ))}
        {questions.length === 0 && <Card>No questions in this paper.</Card>}
        <Button type="primary" size="large" loading={submitting} disabled={questions.length === 0} onClick={confirmSubmit}>
          Submit answers
        </Button>
      </Space>
    </div>
  );
}

export default function StudentAttemptPage() {
  return (
    <ProtectedRoute allowedRoles="SCHOOL_STUDENT">
      <AttemptInner />
    </ProtectedRoute>
  );
}
