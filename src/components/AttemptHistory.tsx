"use client";

import React from 'react';
import { AttemptHistoryItem, AttemptHistoryProps } from '@/types';
import YouTubeEmbed from './YouTubeEmbed';
import { Busy, Empty } from '@/components/v2student/legacy/kit';
import { Card, Chip } from '@/ui/v2';
import { LinkButton as ButtonLink } from '@/components/v2student/legacy/LinkButton';
import type { ChipTone } from '@/ui/v2/Chip';

const STATUS: Record<string, { tone: ChipTone; word: string }> = {
    SUBMITTED: { tone: 'positive', word: 'Submitted' },
    IN_PROGRESS: { tone: 'caution', word: 'In progress' },
    ABANDONED: { tone: 'pen', word: 'Abandoned' },
};

const level = (p: number) => (p >= 80 ? 'text-positive' : p >= 60 ? 'text-accent' : p >= 40 ? 'text-caution' : 'text-pen');
const barTone = (p: number) => (p >= 80 ? 'bg-positive' : p >= 60 ? 'bg-accent' : p >= 40 ? 'bg-caution' : 'bg-pen');

const formatDate = (dateString: string) =>
    new Date(dateString).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });

/** All previous attempts for one paper: number, status, date, marks and a link to the full feedback. */
export const AttemptHistory: React.FC<AttemptHistoryProps> = ({ attempts, paperId, loading = false, bundleId, videoUrl }) => {
    const getLink = (path: string) => (bundleId ? `${path}?bundleId=${bundleId}` : path);
    const pct = (a: AttemptHistoryItem) => {
        const total = a.paperTotalMarks || 100; // fall back to 100 if not set
        return total > 0 ? (a.totalMarks / total) * 100 : 0;
    };

    if (loading) return <Busy label="Loading attempts" />;

    if (!attempts || attempts.length === 0) {
        return (
            <Empty title="No attempts yet" href={getLink(`/papers/${paperId}/attempt`)} action="Start your first attempt">
                Your attempts will be listed here with the feedback for each one.
            </Empty>
        );
    }

    return (
        <div className="flex flex-col gap-6">
            <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                    <h3 className="font-serif text-step-2 font-bold text-ink">Your previous attempts</h3>
                    <p className="text-step-0 text-ink-soft">Open an attempt to see detailed feedback and answers.</p>
                </div>
                <p className="text-step--1 text-ink-soft">
                    Total attempts <span className="ml-1 font-serif text-step-2 font-bold tabular-nums text-ink">{attempts.length}</span>
                </p>
            </div>

            {videoUrl ? (
                <div>
                    <h3 className="mb-3 font-serif text-step-1 font-bold text-ink">Paper explanation</h3>
                    <YouTubeEmbed videoUrl={videoUrl} title="Paper explanation video" />
                </div>
            ) : null}

            <ul className="flex flex-col gap-4" aria-label="Attempts">
                {attempts.map((attempt, index) => {
                    const percentage = pct(attempt);
                    const st = STATUS[attempt.status] ?? { tone: 'neutral' as ChipTone, word: attempt.status };
                    return (
                        <li key={attempt.id}>
                            <Card className="flex flex-col gap-3 p-4" data-testid="attempt-card">
                                <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
                                    <div className="min-w-0 flex-1 basis-64">
                                        <div className="mb-2 flex flex-wrap items-center gap-2">
                                            <h4 className="font-serif text-step-1 font-bold text-ink">Attempt {attempt.attemptNumber}</h4>
                                            <Chip tone={st.tone}>{st.word}</Chip>
                                            {index === 0 ? <Chip tone="accent" icon={false}>Latest</Chip> : null}
                                        </div>
                                        <p className="flex flex-wrap gap-x-5 gap-y-1 text-step--1 text-ink-soft">
                                            <span>{formatDate(attempt.completedAt || attempt.startedAt)}</span>
                                            <span>{attempt.timeTakenMinutes} min</span>
                                            <span>{attempt.totalMarks} marks</span>
                                        </p>
                                        {attempt.overallFeedbackSummary ? (
                                            <p className="mt-3 line-clamp-2 border-l-4 border-accent bg-surface-sunken p-3 text-step-0 text-ink-soft [overflow-wrap:anywhere]">{attempt.overallFeedbackSummary}</p>
                                        ) : null}
                                    </div>
                                    <div className="sm:text-right">
                                        <p className="font-serif text-step-4 font-bold tabular-nums text-ink">
                                            {attempt.totalMarks}
                                            <span className="text-step-1 text-ink-soft">/{attempt.paperTotalMarks || '?'}</span>
                                        </p>
                                        <p className={`text-step-1 font-bold tabular-nums ${level(percentage)}`}>{percentage.toFixed(0)}%</p>
                                        <div className="mt-1 h-2 sm:ml-auto w-24 overflow-hidden rounded-t-pill bg-line" aria-hidden="true">
                                            <div className={`h-full rounded-t-pill ${barTone(percentage)}`} style={{ width: `${Math.min(100, percentage)}%` }} />
                                        </div>
                                    </div>
                                </div>
                                <div className="border-t border-line pt-3">
                                    <ButtonLink href={getLink(`/papers/${paperId}/attempts/${attempt.id}`)} variant="secondary">
                                        View full details<span className="v2-sr-only">: attempt {attempt.attemptNumber}</span>
                                    </ButtonLink>
                                </div>
                            </Card>
                        </li>
                    );
                })}
            </ul>
        </div>
    );
};
