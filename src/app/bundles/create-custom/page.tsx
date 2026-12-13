"use client";

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { message, Input, Button, Spin, Modal } from 'antd';
import {
    PlusOutlined,
    DeleteOutlined,
    CreditCardOutlined,
    BookOutlined,
    CheckCircleFilled,
    SearchOutlined,
    ClockCircleOutlined,
} from '@ant-design/icons';

import ProtectedRoute from '@/components/ProtectedRoute';
import { customBundleService, CustomBundleDto } from '@/services/customBundleService';
import { paperService } from '@/services/paperService';
import { PaperDto } from '@/types';
import PayHereCheckout from '@/components/PayHereCheckout';

const TYPE_COLORS: Record<string, { bg: string; text: string }> = {
    MCQ:   { bg: 'bg-accent-soft',    text: 'text-accent-strong'    },
    ESSAY: { bg: 'bg-positive-soft', text: 'text-positive' },
    MIXED: { bg: 'bg-review-soft',  text: 'text-review'  },
};

const TYPE_STRIP: Record<string, string> = {
    MCQ:   'bg-accent',
    ESSAY: 'bg-positive',
    MIXED: 'bg-review',
};

export default function CreateCustomBundlePage() {
    const router = useRouter();

    const [loading, setLoading] = useState(true);
    const [bundle, setBundle] = useState<CustomBundleDto | null>(null);
    const [pricePerPaper, setPricePerPaper] = useState(2);
    const [papers, setPapers] = useState<PaperDto[]>([]);
    const [selectedPapers, setSelectedPapers] = useState<Set<number>>(new Set());

    // Search & filter
    const [searchQuery, setSearchQuery] = useState('');
    const [typeFilter, setTypeFilter] = useState<'ALL' | 'MCQ' | 'ESSAY' | 'MIXED'>('ALL');
    const [pastPaperOnly, setPastPaperOnly] = useState(false);

    // Pagination (server-side). currentPage is 1-indexed for the UI.
    const [currentPage, setCurrentPage] = useState(1);
    const [totalPapers, setTotalPapers] = useState(0);
    // Details of selected papers, which may not be on the current search page.
    const [selectedDetails, setSelectedDetails] = useState<Record<number, PaperDto>>({});
    const pageSize = 12;

    // Bundle creation
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [bundleName, setBundleName] = useState('');
    const [bundleDescription, setBundleDescription] = useState('');
    const [creating, setCreating] = useState(false);

    // Payment
    const [showPayment, setShowPayment] = useState(false);

    const MAX_PAPERS = 5;

    // Price and existing draft, with the details of the papers already in it.
    useEffect(() => {
        const init = async () => {
            try {
                setLoading(true);
                const [price, draft] = await Promise.all([
                    customBundleService.getPricePerPaper(),
                    customBundleService.getMyDraft(),
                ]);
                setPricePerPaper(price);
                if (draft) {
                    setBundle(draft);
                    setSelectedPapers(new Set(draft.paperIds));
                    const details = await Promise.all(draft.paperIds.map(id => paperService.getPaper(id).catch(() => null)));
                    const map: Record<number, PaperDto> = {};
                    details.forEach(p => { if (p) map[p.id] = p; });
                    setSelectedDetails(map);
                }
            } catch (error) {
                console.error('Error loading data:', error);
                message.error('Failed to load data');
            } finally {
                setLoading(false);
            }
        };
        init();
    }, []);

    // SCALE-3: search, filters and paging happen on the server (debounced). Never loads every paper.
    useEffect(() => {
        const handle = setTimeout(async () => {
            try {
                const result = await paperService.searchPapers(searchQuery, currentPage - 1, pageSize, {
                    type: typeFilter === 'ALL' ? undefined : typeFilter,
                    pastPaper: pastPaperOnly || undefined,
                });
                setPapers(result.content);
                setTotalPapers(result.totalElements);
            } catch (error) {
                console.error('Error loading papers:', error);
                message.error('Failed to load papers');
            }
        }, 300);
        return () => clearTimeout(handle);
    }, [searchQuery, typeFilter, pastPaperOnly, currentPage]);

    const totalPages = Math.ceil(totalPapers / pageSize);
    const totalPrice = selectedPapers.size * pricePerPaper;
    const selectedCount = selectedPapers.size;
    const progressPct = (selectedCount / MAX_PAPERS) * 100;

    // ── Handlers ──────────────────────────────────────────────────────────────

    const handleCreateBundle = async () => {
        if (!bundleName.trim()) { message.error('Please enter a bundle name'); return; }
        try {
            setCreating(true);
            const newBundle = await customBundleService.createBundle({ name: bundleName, description: bundleDescription });
            setBundle(newBundle);
            setShowCreateModal(false);
            setBundleName('');
            setBundleDescription('');
            message.success('Bundle created! Now pick your papers.');
        } catch (error: any) {
            message.error(error.response?.data?.message || 'Failed to create bundle');
        } finally {
            setCreating(false);
        }
    };

    const handleAddPaper = async (paperId: number) => {
        if (!bundle) return;
        if (selectedPapers.size >= MAX_PAPERS) {
            message.warning(`You can only add up to ${MAX_PAPERS} papers`);
            return;
        }
        try {
            const updated = await customBundleService.addPaper(bundle.id, paperId);
            setBundle(updated);
            setSelectedPapers(new Set(updated.paperIds));
            const paper = papers.find(p => p.id === paperId);
            if (paper) setSelectedDetails(prev => ({ ...prev, [paperId]: paper }));
        } catch (error: any) {
            message.error(error.response?.data?.message || 'Failed to add paper');
        }
    };

    const handleRemovePaper = async (paperId: number) => {
        if (!bundle) return;
        try {
            const updated = await customBundleService.removePaper(bundle.id, paperId);
            setBundle(updated);
            setSelectedPapers(new Set(updated.paperIds));
        } catch (error: any) {
            message.error(error.response?.data?.message || 'Failed to remove paper');
        }
    };

    const handleDeleteBundle = async () => {
        if (!bundle) return;
        Modal.confirm({
            title: 'Delete this bundle draft?',
            content: 'This will permanently remove your draft and all selected papers.',
            okText: 'Yes, delete it',
            okType: 'danger',
            onOk: async () => {
                try {
                    await customBundleService.deleteBundle(bundle.id);
                    setBundle(null);
                    setSelectedPapers(new Set());
                    message.success('Bundle deleted');
                } catch {
                    message.error('Failed to delete bundle');
                }
            },
        });
    };

    const handlePurchaseClick = () => {
        if (!bundle || selectedCount === 0) {
            message.warning('Add at least one paper before purchasing');
            return;
        }
        setShowPayment(true);
    };

    // ── Loading ────────────────────────────────────────────────────────────────

    if (loading) {
        return (
            <ProtectedRoute allowedRoles={['STUDENT', 'SCHOOL_STUDENT']}>
                <div className="min-h-screen flex items-center justify-center bg-surface-sunken ">
                    <div className="text-center">
                        <Spin size="large" />
                        <p className="mt-4 text-ink-soft font-medium">Loading your workspace...</p>
                    </div>
                </div>
            </ProtectedRoute>
        );
    }

    // ── Render ─────────────────────────────────────────────────────────────────

    return (
        <ProtectedRoute allowedRoles={['STUDENT', 'SCHOOL_STUDENT']}>
            <div className="min-h-screen bg-surface-sunken ">

                {/* ── Page Header ── */}
                <div className="bg-surface-raised border-b border-line shadow-sm">
                    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5">
                        <div className="flex items-center justify-between flex-wrap gap-4">
                            <div>
                                <h1 className="text-2xl font-bold text-ink">Build Your Study Bundle</h1>
                                <p className="text-ink-soft mt-0.5 text-sm">
                                    Mix and match up to {MAX_PAPERS} papers — ${pricePerPaper.toFixed(2)} each
                                </p>
                            </div>

                            {bundle && (
                                <div className="flex items-center gap-4">
                                    {/* Desktop progress bar */}
                                    <div className="hidden sm:flex flex-col items-end gap-1.5">
                                        <span className="text-xs font-semibold text-ink-soft uppercase tracking-wide">
                                            {selectedCount} of {MAX_PAPERS} papers selected
                                        </span>
                                        <div className="w-48 h-2 bg-line rounded-full overflow-hidden">
                                            <div
                                                className="h-full rounded-full transition-all duration-500"
                                                style={{
                                                    width: `${progressPct}%`,
                                                    background: selectedCount === MAX_PAPERS
                                                        ? 'linear-gradient(90deg, #10b981, #059669)'
                                                        : 'linear-gradient(90deg, #6366f1, #8b5cf6)',
                                                }}
                                            />
                                        </div>
                                    </div>
                                    <Button
                                        type="primary"
                                        size="large"
                                        icon={<CreditCardOutlined />}
                                        onClick={handlePurchaseClick}
                                        disabled={selectedCount === 0}
                                        className="bg-accent hover:bg-accent border-none font-semibold shadow-md"
                                    >
                                        Pay ${totalPrice.toFixed(2)}
                                    </Button>
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">

                    {/* ── No Bundle State ── */}
                    {!bundle && (
                        <div className="flex items-center justify-center min-h-[60vh]">
                            <div className="text-center max-w-md">
                                <div className="w-24 h-24 bg-accent-soft rounded-full flex items-center justify-center mx-auto mb-6">
                                    <BookOutlined className="text-4xl text-accent" />
                                </div>
                                <h2 className="text-2xl font-bold text-ink mb-3">Start Building</h2>
                                <p className="text-ink-soft mb-8 leading-relaxed">
                                    Give your bundle a name, then hand-pick the papers you want to practice.
                                    Mix subjects, exam types, past papers — it&apos;s yours to design.
                                </p>
                                <Button
                                    type="primary"
                                    icon={<PlusOutlined />}
                                    onClick={() => setShowCreateModal(true)}
                                    size="large"
                                    className="bg-accent hover:bg-accent border-none font-semibold px-8 shadow-lg"
                                >
                                    Create New Bundle
                                </Button>
                            </div>
                        </div>
                    )}

                    {/* ── Bundle Builder ── */}
                    {bundle && (
                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

                            {/* Left: Paper Selection */}
                            <div className="lg:col-span-2 space-y-4">

                                {/* Search & Filter Bar */}
                                <div className="bg-surface-raised rounded-xl shadow-sm border border-line p-4 space-y-3">
                                    <Input
                                        prefix={<SearchOutlined className="text-ink-soft" />}
                                        placeholder="Search by name or description..."
                                        value={searchQuery}
                                        onChange={e => { setSearchQuery(e.target.value); setCurrentPage(1); }}
                                        size="large"
                                        className="rounded-lg"
                                        allowClear
                                    />

                                    {/* Quick-filter pills */}
                                    <div className="flex flex-wrap gap-2">
                                        {(['ALL', 'MCQ', 'ESSAY', 'MIXED'] as const).map(t => (
                                            <button
                                                key={t}
                                                onClick={() => { setTypeFilter(t); setCurrentPage(1); }}
                                                className={`px-4 py-1.5 rounded-full text-sm font-semibold border transition-all ${
 typeFilter === t
 ? 'bg-accent text-accent-on border-accent shadow-sm'
 : 'bg-surface-raised text-ink-soft border-line-strong hover:border-accent hover:text-accent'
 }`}
                                            >
                                                {t === 'ALL' ? 'All Types' : t}
                                            </button>
                                        ))}
                                        <button
                                            onClick={() => { setPastPaperOnly(p => !p); setCurrentPage(1); }}
                                            className={`px-4 py-1.5 rounded-full text-sm font-semibold border transition-all flex items-center gap-1.5 ${
 pastPaperOnly
 ? 'bg-caution text-accent-on border-caution shadow-sm'
 : 'bg-surface-raised text-ink-soft border-line-strong hover:border-caution hover:text-caution'
 }`}
                                        >
                                            <ClockCircleOutlined />
                                            Past Papers
                                        </button>
                                    </div>

                                    <p className="text-xs text-ink-soft">
                                        {totalPapers} paper{totalPapers !== 1 ? 's' : ''}
                                        {searchQuery || typeFilter !== 'ALL' || pastPaperOnly
                                            ? ' match your filters'
                                            : ' available'}
                                    </p>
                                </div>

                                {/* Paper Grid */}
                                {papers.length === 0 ? (
                                    <div className="bg-surface-raised rounded-xl border border-line shadow-sm p-12 text-center">
                                        <div className="text-5xl mb-4">🔍</div>
                                        <h3 className="text-lg font-bold text-ink-soft mb-2">No papers match</h3>
                                        <p className="text-ink-soft text-sm">Try adjusting your search or filters</p>
                                        <button
                                            onClick={() => { setSearchQuery(''); setTypeFilter('ALL'); setPastPaperOnly(false); setCurrentPage(1); }}
                                            className="mt-4 text-accent text-sm font-semibold hover:underline"
                                        >
                                            Clear all filters
                                        </button>
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        {papers.map(paper => {
                                            const isSelected = selectedPapers.has(paper.id);
                                            const isDisabled = !isSelected && selectedCount >= MAX_PAPERS;
                                            const colors = TYPE_COLORS[paper.type] || TYPE_COLORS.MCQ;
                                            const strip = TYPE_STRIP[paper.type] || TYPE_STRIP.MCQ;

                                            return (
                                                <div
                                                    key={paper.id}
                                                    onClick={() => !isDisabled && (isSelected ? handleRemovePaper(paper.id) : handleAddPaper(paper.id))}
                                                    className={`relative bg-surface-raised rounded-xl border-2 transition-all duration-200 overflow-hidden ${
 isSelected
 ? 'border-accent shadow-md cursor-pointer'
 : isDisabled
 ? 'border-line opacity-50 cursor-not-allowed'
 : 'border-line hover:border-accent hover:shadow-md cursor-pointer'
 }`}
                                                >
                                                    {/* Coloured top strip */}
                                                    <div className={`h-1.5 w-full ${strip}`} />

                                                    <div className="p-4">
                                                        {/* Badges */}
                                                        <div className="flex flex-wrap gap-1.5 mb-3">
                                                            <span className={`text-xs font-semibold px-2 py-0.5 rounded-md ${colors.bg} ${colors.text}`}>
                                                                {paper.type}
                                                            </span>
                                                            {paper.pastPaper && (
                                                                <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-caution-soft text-caution">
                                                                    Past Paper
                                                                </span>
                                                            )}
                                                            {(paper.examTypes ?? []).slice(0, 1).map(et => (
                                                                <span key={et} className="text-xs font-medium px-2 py-0.5 rounded-md bg-surface-sunken text-ink-soft">
                                                                    {et}
                                                                </span>
                                                            ))}
                                                        </div>

                                                        <h3 className="font-semibold text-ink text-sm leading-snug line-clamp-2 mb-1">
                                                            {paper.name}
                                                        </h3>
                                                        {paper.description && (
                                                            <p className="text-xs text-ink-soft line-clamp-2 mb-3">
                                                                {paper.description}
                                                            </p>
                                                        )}

                                                        <div className="flex items-center justify-between pt-2 border-t border-line">
                                                            <span className="text-xs text-ink-soft font-medium">
                                                                ${pricePerPaper.toFixed(2)}
                                                            </span>
                                                            <button
                                                                onClick={e => {
                                                                    e.stopPropagation();
                                                                    if (!isDisabled) {
                                                                        isSelected
                                                                            ? handleRemovePaper(paper.id)
                                                                            : handleAddPaper(paper.id);
                                                                    }
                                                                }}
                                                                disabled={isDisabled}
                                                                className={`text-xs font-semibold px-3 py-1.5 rounded-lg transition-all ${
 isSelected
 ? 'bg-accent text-accent-on hover:bg-pen'
 : isDisabled
 ? 'bg-surface-sunken text-ink-soft cursor-not-allowed'
 : 'bg-accent-soft text-accent-strong hover:bg-accent hover:text-accent-on'
 }`}
                                                            >
                                                                {isSelected ? '✓ Added' : '+ Add'}
                                                            </button>
                                                        </div>
                                                    </div>

                                                    {/* Checkmark overlay */}
                                                    {isSelected && (
                                                        <div className="absolute top-3 right-3">
                                                            <CheckCircleFilled className="text-accent text-lg" />
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}

                                {/* Pagination */}
                                {totalPages > 1 && (
                                    <div className="flex justify-center items-center gap-2 pt-2">
                                        <button
                                            disabled={currentPage === 1}
                                            onClick={() => setCurrentPage(p => p - 1)}
                                            className="px-4 py-2 text-sm font-medium rounded-lg border border-line hover:border-accent disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                                        >
                                            ← Previous
                                        </button>
                                        <span className="px-3 py-2 text-sm text-ink-soft">
                                            {currentPage} / {totalPages}
                                        </span>
                                        <button
                                            disabled={currentPage >= totalPages}
                                            onClick={() => setCurrentPage(p => p + 1)}
                                            className="px-4 py-2 text-sm font-medium rounded-lg border border-line hover:border-accent disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                                        >
                                            Next →
                                        </button>
                                    </div>
                                )}
                            </div>

                            {/* Right: Sticky Summary */}
                            <div className="lg:col-span-1">
                                <div className="sticky top-6 space-y-4">

                                    {/* Progress + Price Card */}
                                    <div className="bg-surface-raised rounded-xl border border-line shadow-sm p-5">
                                        <div className="mb-4">
                                            <h2 className="font-bold text-ink">{bundle.name}</h2>
                                            {bundle.description && (
                                                <p className="text-xs text-ink-soft mt-0.5">{bundle.description}</p>
                                            )}
                                        </div>

                                        {/* Slot indicators */}
                                        <div className="flex gap-2 mb-4">
                                            {Array.from({ length: MAX_PAPERS }).map((_, i) => {
                                                const paperId = Array.from(selectedPapers)[i];
                                                const paper = paperId ? selectedDetails[paperId] : null;
                                                return (
                                                    <div
                                                        key={i}
                                                        className={`flex-1 h-8 rounded-lg flex items-center justify-center text-xs font-bold transition-all ${
 paper
 ? 'bg-accent text-accent-on'
 : 'bg-surface-sunken text-ink-soft border-2 border-dashed border-line'
 }`}
                                                    >
                                                        {paper ? '✓' : i + 1}
                                                    </div>
                                                );
                                            })}
                                        </div>

                                        {/* Progress bar (mobile) */}
                                        <div className="sm:hidden mb-4">
                                            <div className="flex justify-between text-xs font-semibold text-ink-soft mb-1">
                                                <span>{selectedCount} of {MAX_PAPERS} selected</span>
                                            </div>
                                            <div className="w-full h-2 bg-surface-sunken rounded-full overflow-hidden">
                                                <div
                                                    className="h-full rounded-full transition-all duration-500 bg-accent"
                                                    style={{ width: `${progressPct}%` }}
                                                />
                                            </div>
                                        </div>

                                        {/* Price */}
                                        <div className="border-t border-line pt-3 space-y-1.5">
                                            <div className="flex justify-between text-sm text-ink-soft">
                                                <span>Papers</span>
                                                <span>{selectedCount} × ${pricePerPaper.toFixed(2)}</span>
                                            </div>
                                            <div className="flex justify-between font-bold text-lg pt-1">
                                                <span className="text-ink">Total</span>
                                                <span className="text-accent">${totalPrice.toFixed(2)}</span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Selected Papers List */}
                                    {selectedCount > 0 && (
                                        <div className="bg-surface-raised rounded-xl border border-line shadow-sm p-5">
                                            <h4 className="font-semibold text-ink-soft text-sm mb-3">Selected Papers</h4>
                                            <div className="space-y-2 max-h-52 overflow-y-auto">
                                                {Array.from(selectedPapers).map(id => {
                                                    const paper = selectedDetails[id];
                                                    return paper ? (
                                                        <div key={id} className="flex items-center justify-between gap-2 text-sm group/item">
                                                            <div className="flex items-center gap-2 min-w-0">
                                                                <div className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${TYPE_STRIP[paper.type] || 'bg-ink-soft'}`} />
                                                                <span className="truncate text-ink-soft">{paper.name}</span>
                                                            </div>
                                                            <button
                                                                onClick={() => handleRemovePaper(id)}
                                                                className="text-ink-soft hover:text-pen transition-colors flex-shrink-0 text-lg leading-none opacity-0 group-hover/item:opacity-100"
                                                            >
                                                                ×
                                                            </button>
                                                        </div>
                                                    ) : null;
                                                })}
                                            </div>
                                        </div>
                                    )}

                                    {/* Actions */}
                                    <div className="space-y-2">
                                        <Button
                                            type="primary"
                                            size="large"
                                            block
                                            icon={<CreditCardOutlined />}
                                            onClick={handlePurchaseClick}
                                                disabled={selectedCount === 0}
                                            className="bg-accent hover:bg-accent border-none font-semibold h-12 shadow-md"
                                        >
                                            {selectedCount === 0
                                                ? 'Select papers to continue'
                                                : `Pay $${totalPrice.toFixed(2)}`}
                                        </Button>
                                        <Button
                                            danger
                                            block
                                            icon={<DeleteOutlined />}
                                            onClick={handleDeleteBundle}
                                            className="font-medium"
                                        >
                                            Delete Draft
                                        </Button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                {/* Create Bundle Modal */}
                <Modal
                    title={
                        <div className="flex items-center gap-2">
                            <BookOutlined className="text-accent" />
                            <span>Name Your Bundle</span>
                        </div>
                    }
                    open={showCreateModal}
                    onCancel={() => setShowCreateModal(false)}
                    onOk={handleCreateBundle}
                    confirmLoading={creating}
                    okText="Let's Build It"
                    okButtonProps={{ className: 'bg-accent hover:bg-accent border-none' }}
                >
                    <div className="space-y-4 py-4">
                        <div>
                            <label className="block text-sm font-medium text-ink-soft mb-1">Bundle Name *</label>
                            <Input
                                value={bundleName}
                                onChange={e => setBundleName(e.target.value)}
                                placeholder="e.g., A/L Chemistry Revision Pack"
                                maxLength={100}
                                size="large"
                                onPressEnter={handleCreateBundle}
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-ink-soft mb-1">Description (optional)</label>
                            <Input.TextArea
                                value={bundleDescription}
                                onChange={e => setBundleDescription(e.target.value)}
                                placeholder="What are you preparing for?"
                                rows={3}
                                maxLength={500}
                            />
                        </div>
                    </div>
                </Modal>

                {/* Payment */}
                {bundle && (
                    <PayHereCheckout
                        visible={showPayment}
                        amount={totalPrice}
                        description={`Custom Bundle: ${bundle.name} (${selectedCount} paper${selectedCount !== 1 ? 's' : ''})`}
                        order={{ kind: 'CUSTOM_BUNDLE', customBundleId: bundle.id }}
                        onClose={() => setShowPayment(false)}
                    />
                )}
            </div>
        </ProtectedRoute>
    );
}
