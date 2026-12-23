'use client';

import CaptchaBox from '@/components/CaptchaBox';
import { useCaptchaReady } from '@/services/captcha';
import { useBrand } from '@/config/brand';
import { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import { reviewService, ReviewDto, ReviewSubmission } from '@/services/reviewService';
import { improvementService, ImprovementDto, ImprovementSubmission } from '@/services/improvementService';
import StudentPage from '@/components/v2student/legacy/StudentPage';
import { PageHead, TextAreaField } from '@/components/v2student/legacy/kit';
import { Button, Callout, Card, Chip, SegmentedControl, useToast } from '@/ui/v2';
import type { ChipTone } from '@/ui/v2/Chip';

const STATUS_TONE: Record<string, ChipTone> = { APPROVED: 'positive', IMPLEMENTED: 'positive', PENDING: 'caution', UNDER_REVIEW: 'review', REJECTED: 'pen' };
const statusWord = (s: string) => s.charAt(0) + s.slice(1).toLowerCase().replace('_', ' ');

/** One to five, as a labelled radio group so a keyboard and a screen reader can use it. 44px targets. */
function RatingField({ value, onChange }: { value: number; onChange: (n: number) => void }) {
    return (
        <fieldset>
            <legend className="mb-1 text-step-0 font-semibold text-ink">Rating</legend>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Rating out of 5">
                {[1, 2, 3, 4, 5].map((n) => (
                    <label key={n} className={`v2-state flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-t-md border px-3 font-serif text-step-1 font-bold focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-2 focus-within:outline-focus ${value === n ? 'border-accent bg-accent-soft text-accent-strong' : 'border-line-strong bg-surface-raised text-ink'}`}>
                        <input type="radio" name="rating" value={n} checked={value === n} onChange={() => onChange(n)} className="v2-sr-only" />
                        {n}
                        <span className="v2-sr-only"> {n === 1 ? 'star' : 'stars'}</span>
                    </label>
                ))}
            </div>
            <p className="mt-1 text-step--1 text-ink-soft">1 is poor, 5 is excellent.</p>
        </fieldset>
    );
}

function FeedbackContent() {
  const captchaReady = useCaptchaReady();
    const brand = useBrand();
    const { user } = useAuth();
    const toast = useToast();
    const [tab, setTab] = useState<'review' | 'improvement'>('review');
    const [loading, setLoading] = useState(false);

    // Review state
    const [rating, setRating] = useState(0);
    const [reviewText, setReviewText] = useState('');
    const [myReviews, setMyReviews] = useState<ReviewDto[]>([]);

    // Improvement state
    const [improvementText, setImprovementText] = useState('');
    const [issueDescription, setIssueDescription] = useState('');
    const [myImprovements, setMyImprovements] = useState<ImprovementDto[]>([]);

    useEffect(() => {
        if (user) {
            loadReviews();
            loadImprovements();
        }
    }, [user]);

    const loadReviews = async () => {
        try {
            setMyReviews(await reviewService.getMyReviews());
        } catch (error) {
            console.error('Error loading reviews:', error);
        }
    };

    const loadImprovements = async () => {
        try {
            setMyImprovements(await improvementService.getMyImprovements());
        } catch (error) {
            console.error('Error loading improvements:', error);
        }
    };

    const handleSubmitReview = async () => {
        if (rating === 0) {
            toast.push({ tone: 'pen', title: 'Please select a rating' });
            return;
        }
        if (reviewText.length < 10 || reviewText.length > 500) {
            toast.push({ tone: 'pen', title: 'Review must be between 10 and 500 characters' });
            return;
        }

        setLoading(true);
        try {
            const data: ReviewSubmission = { rating, reviewText };
            await reviewService.submitReview(data);
            toast.push({ tone: 'positive', title: 'Review submitted', body: 'It will be reviewed by our team.' });
            setRating(0);
            setReviewText('');
            loadReviews();
        } catch (error: any) {
            toast.push({ tone: 'pen', title: error.message || 'Failed to submit review' });
        } finally {
            setLoading(false);
        }
    };

    const handleSubmitImprovement = async () => {
        if (improvementText.length < 20 || improvementText.length > 1000) {
            toast.push({ tone: 'pen', title: 'Suggestion must be between 20 and 1000 characters' });
            return;
        }

        setLoading(true);
        try {
            const data: ImprovementSubmission = { improvementText, issueDescription: issueDescription || undefined };
            await improvementService.submitImprovement(data);
            toast.push({ tone: 'positive', title: 'Suggestion submitted' });
            setImprovementText('');
            setIssueDescription('');
            loadImprovements();
        } catch (error) {
            toast.push({ tone: 'pen', title: 'Failed to submit suggestion' });
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="mx-auto max-w-[56rem]">
            <PageHead title="Feedback and ideas" lead={`Help us improve ${brand.name} by sharing your experience and suggestions.`} />

            <SegmentedControl<'review' | 'improvement'>
                label="Feedback type"
                value={tab}
                onChange={setTab}
                options={[{ value: 'review', label: 'Review' }, { value: 'improvement', label: 'Suggestion' }]}
                className="mb-6"
            />

            {tab === 'review' ? (
                <div className="flex flex-col gap-8">
                    <Card className="flex flex-col gap-4 p-5">
                        <h2 className="font-serif text-step-2 font-bold text-ink">Rate your experience</h2>
                        <RatingField value={rating} onChange={setRating} />
                        <TextAreaField label={`Your review (${reviewText.length}/500)`} value={reviewText} onChange={(e) => setReviewText(e.target.value)} maxLength={500} rows={5} placeholder={`Share your experience with ${brand.name}. What helped you improve?`} />
                        <CaptchaBox />
                        <div><Button size="lg" loading={loading} disabled={!captchaReady} loadingLabel="Submitting" onClick={handleSubmitReview}>Submit review</Button></div>
                    </Card>

                    <section aria-labelledby="mine-h">
                        <h2 id="mine-h" className="mb-3 font-serif text-step-2 font-bold text-ink">My reviews</h2>
                        {myReviews.length === 0 ? (
                            <p className="text-step-0 text-ink-soft">No reviews yet.</p>
                        ) : (
                            <ul className="flex flex-col gap-3">
                                {myReviews.map((review) => (
                                    <li key={review.id}>
                                        <Card className="flex flex-col gap-2">
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <p className="font-serif text-step-1 font-bold tabular-nums text-ink">{review.rating}/5<span className="v2-sr-only"> stars</span></p>
                                                <Chip tone={STATUS_TONE[review.status] ?? 'neutral'}>{statusWord(review.status)}</Chip>
                                            </div>
                                            <p className="text-step-0 text-ink [overflow-wrap:anywhere]">{review.reviewText}</p>
                                            <p className="text-step--1 text-ink-soft">Submitted {new Date(review.createdAt).toLocaleDateString()}</p>
                                        </Card>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>
                </div>
            ) : (
                <div className="flex flex-col gap-8">
                    <Card className="flex flex-col gap-4 p-5">
                        <h2 className="font-serif text-step-2 font-bold text-ink">Share your ideas</h2>
                        <TextAreaField label={`Improvement suggestion (${improvementText.length}/1000)`} value={improvementText} onChange={(e) => setImprovementText(e.target.value)} maxLength={1000} rows={6} placeholder={`How can we improve ${brand.name}? What would you like to see?`} />
                        <TextAreaField label={`Issues faced, optional (${issueDescription.length}/1000)`} value={issueDescription} onChange={(e) => setIssueDescription(e.target.value)} maxLength={1000} rows={4} placeholder="Describe any specific issues or bugs you have run into." />
                        <CaptchaBox />
                        <div><Button size="lg" loading={loading} disabled={!captchaReady} loadingLabel="Submitting" onClick={handleSubmitImprovement}>Submit suggestion</Button></div>
                    </Card>

                    <section aria-labelledby="mine-h">
                        <h2 id="mine-h" className="mb-3 font-serif text-step-2 font-bold text-ink">My suggestions</h2>
                        {myImprovements.length === 0 ? (
                            <p className="text-step-0 text-ink-soft">No suggestions yet.</p>
                        ) : (
                            <ul className="flex flex-col gap-3">
                                {myImprovements.map((improvement) => (
                                    <li key={improvement.id}>
                                        <Card className="flex flex-col gap-2">
                                            <div><Chip tone={STATUS_TONE[improvement.status] ?? 'neutral'}>{statusWord(improvement.status)}</Chip></div>
                                            <p className="text-step-0 text-ink [overflow-wrap:anywhere]">{improvement.improvementText}</p>
                                            {improvement.issueDescription ? (
                                                <div className="rounded-t-md bg-surface-sunken p-3">
                                                    <p className="text-step--1 font-semibold text-ink">Issues</p>
                                                    <p className="text-step-0 text-ink-soft [overflow-wrap:anywhere]">{improvement.issueDescription}</p>
                                                </div>
                                            ) : null}
                                            {improvement.adminNotes ? <Callout tone="info" title="Response from the team">{improvement.adminNotes}</Callout> : null}
                                            <p className="text-step--1 text-ink-soft">Submitted {new Date(improvement.createdAt).toLocaleDateString()}</p>
                                        </Card>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>
                </div>
            )}
        </div>
    );
}

export default function FeedbackPage() {
    return (
        <StudentPage>
            <FeedbackContent />
        </StudentPage>
    );
}
