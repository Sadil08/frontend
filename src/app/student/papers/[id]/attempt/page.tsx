"use client";

import React, { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Card, Typography, Input, Button, message, Result, Spin, Space, Tag, Modal } from 'antd';
import ProtectedRoute from '@/components/ProtectedRoute';
import { studentSchoolService } from '@/services/studentSchoolService';
import { SchoolQuestionDto, SchoolAttemptDto, StudentAttemptResultDto } from '@/types/school';

const { Title, Paragraph } = Typography;

function AttemptInner() {
  const params = useParams();
  const router = useRouter();
  const paperId = Number(params?.id);

  const [loading, setLoading] = useState(true);
  const [questions, setQuestions] = useState<SchoolQuestionDto[]>([]);
  const [attempt, setAttempt] = useState<SchoolAttemptDto | null>(null);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [result, setResult] = useState<StudentAttemptResultDto | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    if (!paperId) return;
    setLoading(true);
    try {
      // Start (or resume) the attempt, then load the questions to answer.
      const att = await studentSchoolService.start(paperId);
      setAttempt(att);
      if (att.status && att.status !== 'IN_PROGRESS') {
        // Already submitted — show the result instead of the form.
        setResult(await studentSchoolService.result(att.id));
      } else {
        setQuestions(await studentSchoolService.questions(paperId));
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

  const submit = async () => {
    if (!attempt) return;
    Modal.confirm({
      title: 'Submit your answers?',
      content: 'You will not be able to change them after submitting.',
      okText: 'Submit',
      onOk: async () => {
        setSubmitting(true);
        try {
          // Persist every answered question, then submit.
          for (const q of questions) {
            const text = answers[q.id];
            if (text && text.trim()) {
              await studentSchoolService.answer(attempt.id, q.id, text);
            }
          }
          const submitted = await studentSchoolService.submit(attempt.id);
          message.success('Submitted!');
          setAttempt(submitted);
          setResult(await studentSchoolService.result(submitted.id));
        } catch {
          /* toasted */
        } finally {
          setSubmitting(false);
        }
      },
    });
  };

  if (loading) {
    return <div className="min-h-[50vh] flex items-center justify-center"><Spin size="large" /></div>;
  }

  if (result) {
    return (
      <div className="max-w-2xl mx-auto p-6">
        <Result
          status={result.released ? 'success' : 'info'}
          title={result.released ? `Your mark: ${result.mark ?? '—'}` : 'Submitted'}
          subTitle={result.released
            ? 'Your teacher has released the results.'
            : 'Your answers were submitted. Results will appear once your teacher releases them.'}
          extra={<Button type="primary" onClick={() => router.push('/student')}>Back to dashboard</Button>}
        />
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto p-6">
      <Title level={3}>Attempt paper</Title>
      <Paragraph type="secondary">Answer each question, then submit.</Paragraph>
      <Space direction="vertical" size="large" className="w-full">
        {questions.map((q, i) => (
          <Card key={q.id} title={<>Question {i + 1} {q.marks ? <Tag>{q.marks} marks</Tag> : null}</>}>
            <Paragraph>{q.text}</Paragraph>
            <Input.TextArea
              rows={5}
              placeholder="Your answer…"
              value={answers[q.id] || ''}
              onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value }))}
            />
          </Card>
        ))}
        {questions.length === 0 && <Card>No questions in this paper.</Card>}
        <Button type="primary" size="large" loading={submitting} disabled={questions.length === 0} onClick={submit}>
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
