import React, { useState, useEffect } from 'react';
import { QuestionAttemptDto } from '@/types';
import { ImageUploadExtractor } from './ImageUploadExtractor';
import { ImageLightbox } from './ImageLightbox';
import { API_URL } from '@/utils/apiUrl';
import MathText from '@/components/workspace/MathText';

interface EssayQuestionProps {
    question: QuestionAttemptDto;
    questionNumber: number;
    answerText?: string;
    imageUrl?: string;
    extractedText?: string;
    paperId: number;
    attemptId?: number;  // NEW: Required for extraction tracking
    onAnswerChange: (questionId: number, answerText: string, imageUrl?: string, extractedText?: string) => void;
    disabled?: boolean;
}

export default function EssayQuestion({
    question,
    questionNumber,
    answerText = '',
    imageUrl: initialImageUrl = '',
    extractedText: initialExtractedText = '',
    paperId,
    attemptId,  // NEW: Extraction tracking
    onAnswerChange,
    disabled = false
}: EssayQuestionProps) {
    const [localAnswer, setLocalAnswer] = useState(answerText);
    const [imageUrl, setImageUrl] = useState<string>(initialImageUrl);
    const [extractedText, setExtractedText] = useState<string>(initialExtractedText);

    // NEW: Track extractions from backend (loaded from question prop)
    const [extractionsUsed, setExtractionsUsed] = useState(question.extractionsUsed || 0);
    const [extractionsRemaining, setExtractionsRemaining] = useState(2 - (question.extractionsUsed || 0));

    const MAX_EXTRACTIONS = 2;

    // Update extraction counts when question changes (e.g., new attempt loaded)
    useEffect(() => {
        setExtractionsUsed(question.extractionsUsed || 0);
        setExtractionsRemaining(2 - (question.extractionsUsed || 0));
    }, [question.extractionsUsed]);

    // Sync props with local state
    useEffect(() => {
        setLocalAnswer(answerText);
    }, [answerText]);

    useEffect(() => {
        if (initialImageUrl) setImageUrl(initialImageUrl);
    }, [initialImageUrl]);

    useEffect(() => {
        if (initialExtractedText) setExtractedText(initialExtractedText);
    }, [initialExtractedText]);

    // Determine if image upload is allowed
    const allowImageAnswer = question.allowImageAnswer !== false;
    const recommendImage = question.answerTypeHint === 'diagram';

    const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
        const text = e.target.value;
        setLocalAnswer(text);
        onAnswerChange(question.id, text, imageUrl, extractedText);
    };

    const handleImageExtract = (text: string, url: string) => {
        setExtractedText(text);
        setImageUrl(url);

        // Pass image and extracted text separately
        onAnswerChange(question.id, localAnswer, url, text);
    };

    // Handle extraction count updates from ImageUploadExtractor
    const handleExtractionCountUpdate = (used: number, remaining: number) => {
        setExtractionsUsed(used);
        setExtractionsRemaining(remaining);
    };

    const getFullImageUrl = (url?: string) => {
        if (!url) return '';
        if (url.startsWith('http')) return url;
        const baseUrl = API_URL;
        return `${baseUrl}${url.startsWith('/') ? '' : '/'}${url}`;
    };

    return (
        <div className="space-y-6">
            {/* Question Header */}
            <div className="flex items-start justify-between gap-4">
                <div className="flex-1">
                    <div className="flex items-center gap-3 mb-3">
                        <span className="px-2.5 py-0.5 rounded-md bg-surface-raised border border-line text-step--1 font-semibold text-ink-soft uppercase tracking-wide">
                            Question {questionNumber}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full bg-surface-sunken text-ink-soft text-step--1 font-semibold">
                            {question.marks} {question.marks === 1 ? 'mark' : 'marks'}
                        </span>
                        {recommendImage && (
                            <span className="px-2.5 py-0.5 rounded-full bg-accent-soft text-accent-strong text-step--1 font-semibold">
                                Diagram Recommended
                            </span>
                        )}
                    </div>

                    {/* Question Text */}
                    {!question.hideQuestionText && (
                        <p className="font-serif text-step-1 text-ink leading-relaxed whitespace-pre-wrap">
                            <MathText text={question.text} />
                        </p>
                    )}

                    {/* Display Question Image if required */}
                    {question.requiresImageDisplay && question.imageUrl && (
                        <div className="mt-4">
                            <ImageLightbox
                                src={getFullImageUrl(question.imageUrl)}
                                alt="Question Reference"
                                className="max-w-full h-auto rounded-lg border border-line"
                                style={{ maxHeight: '400px' }}
                            />
                        </div>
                    )}
                </div>
            </div>

            <div className="bg-surface-raised border border-line rounded-xl overflow-hidden">
                {/* Text Input Area */}
                <div className="p-1">
                    <textarea
                        value={localAnswer}
                        onChange={handleTextChange}
                        disabled={disabled}
                        aria-label={`Your answer to question ${questionNumber}`}
                        className="v2-focus w-full min-h-[150px] resize-y bg-surface-sunken px-4 py-3 text-[16px] text-ink placeholder:text-ink-faint"
                        placeholder={
                            recommendImage
                                ? "You can describe your diagram or process here, or upload an image below..."
                                : "Type your answer here..."
                        }
                    />
                </div>

                {/* Image Upload Section */}
                {allowImageAnswer && !disabled && (
                    <div className="bg-surface-sunken border-t border-line p-4">
                        {!imageUrl ? (
                            <div className="space-y-3">
                                <ImageUploadExtractor
                                    endpoint={`/api/student-answers/extract-from-image`}
                                    onExtractionComplete={handleImageExtract}
                                    onExtractionCountUpdate={handleExtractionCountUpdate}
                                    label="Attach Handwritten Answer / Diagram"
                                    attemptId={attemptId}  // NEW: Pass attemptId for tracking
                                    questionId={question.id}  // NEW: Pass questionId for tracking
                                    extractionsUsed={extractionsUsed}
                                    extractionsMax={MAX_EXTRACTIONS}
                                />
                                <span className="text-step--1 text-ink-soft">
                                    Upload a photo of your work. AI will extract and grade it.
                                </span>
                            </div>
                        ) : (
                            <div className="flex items-start gap-4">
                                <div className="relative group">
                                    <ImageLightbox
                                        src={getFullImageUrl(imageUrl)}
                                        alt="Uploaded Answer"
                                        className="h-24 w-auto rounded border border-line-strong"
                                    />
                                    {/* Only show remove if student can re-extract */}
                                    {extractionsRemaining > 0 && (
                                        <button
                                            onClick={() => { setImageUrl(''); setExtractedText(''); }}
                                            className="v2-focus absolute -right-3 -top-3 grid h-11 w-11 place-items-center rounded-t-pill bg-pen text-accent-on"
                                            aria-label="Remove image (uses 1 extraction when you re-upload)"
                                        >
                                            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                                            </svg>
                                        </button>
                                    )}
                                </div>
                                <div className="flex-1">
                                    <p className="text-sm font-medium text-positive flex items-center gap-1 mb-1">
                                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                                        </svg>
                                        Image Uploaded & Processed
                                    </p>
                                    <p className="text-step--1 text-ink-soft">
                                        Extractions used: {extractionsUsed}/{MAX_EXTRACTIONS}
                                    </p>
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {!allowImageAnswer && !disabled && (
                    <div className="bg-surface-sunken border-t border-line px-4 py-2 text-step--1 text-ink-soft italic">
                        Image uploads are disabled for this question.
                    </div>
                )}
            </div>
        </div>
    );
}
