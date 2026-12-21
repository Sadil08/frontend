"use client";

import React, { useState, useEffect } from 'react';

import StudentPage from '@/components/v2student/legacy/StudentPage';
import { Busy, CheckField, SelectField, Empty, PageHead, Pager, TextAreaField, TypeChip } from '@/components/v2student/legacy/kit';
import CreditCheckout from '@/components/credits/CreditCheckout';
import { asCredits, creditWord } from '@/components/credits/v2/creditsModel';
import { customBundleService, CustomBundleDto } from '@/services/customBundleService';
import { paperService } from '@/services/paperService';
import { PaperDto } from '@/types';
import apiClient from '@/utils/apiClient';
import { Button, Card, Chip, Input, Sheet, useToast } from '@/ui/v2';
import { cx } from '@/ui/v2/cx';

const TYPE_FILTERS = [
    { value: 'ALL', label: 'All types' },
    { value: 'MCQ', label: 'Multiple choice' },
    { value: 'ESSAY', label: 'Essay' },
    { value: 'MIXED', label: 'Mixed' },
] as const;

const MAX_PAPERS = 5;
const PAGE_SIZE = 12;

export default function CreateCustomBundlePage() {
    return (
        <StudentPage>
            <Builder />
        </StudentPage>
    );
}

function Builder() {
    const { push } = useToast();

    const [loading, setLoading] = useState(true);
    const [bundle, setBundle] = useState<CustomBundleDto | null>(null);
    const [pricePerPaper, setPricePerPaper] = useState(2);
    const [papers, setPapers] = useState<PaperDto[]>([]);
    const [selectedPapers, setSelectedPapers] = useState<Set<number>>(new Set());

    // Search & filter
    const [searchQuery, setSearchQuery] = useState('');
    const [typeFilter, setTypeFilter] = useState<'ALL' | 'MCQ' | 'ESSAY' | 'MIXED'>('ALL');
    const [pastPaperOnly, setPastPaperOnly] = useState(false);
    const [subjectId, setSubjectId] = useState('');
    const [examTypeId, setExamTypeId] = useState('');
    const [examTypes, setExamTypes] = useState<{ id: number; name: string }[]>([]);
    const [sort, setSort] = useState<'name' | 'newest' | 'marks'>('name');
    const [subjects, setSubjects] = useState<{ id: number; name: string }[]>([]);

    // Pagination (server-side). currentPage is 1-indexed for the UI.
    const [currentPage, setCurrentPage] = useState(1);
    const [totalPapers, setTotalPapers] = useState(0);
    // Details of selected papers, which may not be on the current search page.
    const [selectedDetails, setSelectedDetails] = useState<Record<number, PaperDto>>({});

    // Bundle creation
    const [showCreate, setShowCreate] = useState(false);
    const [bundleName, setBundleName] = useState('');
    const [bundleDescription, setBundleDescription] = useState('');
    const [nameError, setNameError] = useState('');
    const [creating, setCreating] = useState(false);

    const [confirmDelete, setConfirmDelete] = useState(false);

    // Payment
    const [showPayment, setShowPayment] = useState(false);

    const problem = (title: string) => push({ tone: 'pen', title });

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
                push({ tone: 'pen', title: 'Failed to load data' });
            } finally {
                setLoading(false);
            }
        };
        init();
    }, [push]);

    // SCALE-3: search, filters and paging happen on the server (debounced). Never loads every paper.
    useEffect(() => {
        let stale = false;
        const handle = setTimeout(async () => {
            try {
                const result = await paperService.searchPapers(searchQuery, currentPage - 1, PAGE_SIZE, {
                    type: typeFilter === 'ALL' ? undefined : typeFilter,
                    pastPaper: pastPaperOnly || undefined,
                    subjectId: subjectId ? Number(subjectId) : undefined,
                    examTypeId: examTypeId ? Number(examTypeId) : undefined,
                    sort,
                });
                if (stale) return;
                setPapers(result.content);
                setTotalPapers(result.totalElements);
            } catch (error) {
                if (stale) return;
                console.error('Error loading papers:', error);
                push({ tone: 'pen', title: 'Failed to load papers' });
            }
        }, 300);
        return () => { stale = true; clearTimeout(handle); };
    }, [searchQuery, typeFilter, pastPaperOnly, subjectId, examTypeId, sort, currentPage, push]);

    useEffect(() => {
        apiClient.get<{ id: number; name: string }[]>('/api/subjects').then(r => setSubjects(r.data)).catch(() => setSubjects([]));
        apiClient.get<{ id: number; name: string }[]>('/api/exam-types').then(r => setExamTypes(r.data)).catch(() => setExamTypes([]));
    }, []);

    const totalPrice = selectedPapers.size * pricePerPaper;
    const selectedCount = selectedPapers.size;

    // ── Handlers ──────────────────────────────────────────────────────────────

    const handleCreateBundle = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!bundleName.trim()) { setNameError('Please enter a bundle name'); return; }
        try {
            setCreating(true);
            const newBundle = await customBundleService.createBundle({ name: bundleName, description: bundleDescription });
            setBundle(newBundle);
            setShowCreate(false);
            setBundleName('');
            setBundleDescription('');
            push({ tone: 'positive', title: 'Bundle created', body: 'Now pick your papers.' });
        } catch (error: any) {
            problem(error.response?.data?.message || 'Failed to create bundle');
        } finally {
            setCreating(false);
        }
    };

    const handleAddPaper = async (paperId: number) => {
        if (!bundle) return;
        if (selectedPapers.size >= MAX_PAPERS) {
            push({ title: `You can only add up to ${MAX_PAPERS} papers` });
            return;
        }
        try {
            const updated = await customBundleService.addPaper(bundle.id, paperId);
            setBundle(updated);
            setSelectedPapers(new Set(updated.paperIds));
            const paper = papers.find(p => p.id === paperId);
            if (paper) setSelectedDetails(prev => ({ ...prev, [paperId]: paper }));
        } catch (error: any) {
            problem(error.response?.data?.message || 'Failed to add paper');
        }
    };

    const handleRemovePaper = async (paperId: number) => {
        if (!bundle) return;
        try {
            const updated = await customBundleService.removePaper(bundle.id, paperId);
            setBundle(updated);
            setSelectedPapers(new Set(updated.paperIds));
        } catch (error: any) {
            problem(error.response?.data?.message || 'Failed to remove paper');
        }
    };

    const handleDeleteBundle = async () => {
        if (!bundle) return;
        setConfirmDelete(false);
        try {
            await customBundleService.deleteBundle(bundle.id);
            setBundle(null);
            setSelectedPapers(new Set());
            push({ tone: 'positive', title: 'Bundle deleted' });
        } catch {
            problem('Failed to delete bundle');
        }
    };

    const handlePurchaseClick = () => {
        if (!bundle || selectedCount === 0) {
            push({ title: 'Add at least one paper before purchasing' });
            return;
        }
        setShowPayment(true);
    };

    const clearFilters = () => { setSearchQuery(''); setTypeFilter('ALL'); setPastPaperOnly(false); setSubjectId(''); setExamTypeId(''); setSort('name'); setCurrentPage(1); };

    const head = (
        <PageHead
            title="Build your study bundle"
            lead={`Mix and match up to ${MAX_PAPERS} papers, ${creditWord(asCredits(pricePerPaper))} each.`}
            actions={bundle ? (
                <Button onClick={handlePurchaseClick} disabled={selectedCount === 0}>Buy for {creditWord(asCredits(totalPrice))}</Button>
            ) : undefined}
        />
    );

    if (loading) {
        return (
            <>
                {head}
                <Busy label="Loading your draft" />
            </>
        );
    }

    return (
        <>
            {head}

            {!bundle ? (
                <Card className="flex flex-col items-start gap-2 p-6" data-testid="empty">
                    <h2 className="font-serif text-step-2 font-bold text-ink">Start building</h2>
                    <p className="max-w-prose text-step-0 text-ink-soft">
                        Give your bundle a name, then pick the papers you want to practise. Mix subjects, exam types and past papers.
                    </p>
                    <Button className="mt-2" onClick={() => { setNameError(''); setShowCreate(true); }}>Create a new bundle</Button>
                </Card>
            ) : (
                <div className="v2s-two-col">
                    <div className="min-w-0">
                        <Card className="mb-4 flex flex-col gap-3 p-4">
                            <Input
                                type="search"
                                label="Search papers"
                                placeholder="Words from the name, such as 9231 W25"
                                value={searchQuery}
                                onChange={e => { setSearchQuery(e.target.value); setCurrentPage(1); }}
                            />
                            <div role="group" aria-label="Paper type" className="flex flex-wrap gap-2">
                                {TYPE_FILTERS.map(t => (
                                    <Button
                                        key={t.value}
                                        variant={typeFilter === t.value ? 'primary' : 'secondary'}
                                        aria-pressed={typeFilter === t.value}
                                        onClick={() => { setTypeFilter(t.value); setCurrentPage(1); }}
                                    >
                                        {t.label}
                                    </Button>
                                ))}
                            </div>
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                {examTypes.length > 0 ? (
                                    <SelectField label="Exam" value={examTypeId} onChange={e => { setExamTypeId(e.target.value); setCurrentPage(1); }}
                                        options={[{ value: '', label: 'Any exam' }, ...examTypes.map(x => ({ value: String(x.id), label: x.name }))]} />
                                ) : null}
                                {subjects.length > 0 ? (
                                    <SelectField label="Subject" value={subjectId} onChange={e => { setSubjectId(e.target.value); setCurrentPage(1); }}
                                        options={[{ value: '', label: 'Any subject' }, ...subjects.map(x => ({ value: String(x.id), label: x.name }))]} />
                                ) : null}
                                <SelectField label="Sort by" value={sort} onChange={e => { setSort(e.target.value as 'name' | 'newest' | 'marks'); setCurrentPage(1); }}
                                    options={[{ value: 'name', label: 'Name' }, { value: 'newest', label: 'Newest first' }, { value: 'marks', label: 'Most marks first' }]} />
                            </div>
                            <CheckField
                                label="Past papers only"
                                checked={pastPaperOnly}
                                onChange={() => { setPastPaperOnly(p => !p); setCurrentPage(1); }}
                            />
                            <p className="text-step--1 text-ink-soft" role="status">
                                {totalPapers} paper{totalPapers !== 1 ? 's' : ''}
                                {searchQuery || typeFilter !== 'ALL' || pastPaperOnly || subjectId || examTypeId ? ' match your filters' : ' available'}
                            </p>
                        </Card>

                        {papers.length === 0 ? (
                            <Empty title="No papers match">
                                Try a different search, or{' '}
                                <button type="button" onClick={clearFilters} className="v2-focus min-h-[44px] font-semibold text-accent underline">
                                    clear all filters
                                </button>
                                .
                            </Empty>
                        ) : (
                            <ul className="v2s-grid-cards" aria-label="Papers">
                                {papers.map(paper => {
                                    const isSelected = selectedPapers.has(paper.id);
                                    const isDisabled = !isSelected && selectedCount >= MAX_PAPERS;
                                    const toggle = () => (isSelected ? handleRemovePaper(paper.id) : handleAddPaper(paper.id));
                                    return (
                                        <li key={paper.id} className="min-w-0">
                                            <Card className={cx('flex h-full flex-col gap-2 p-4', isSelected && 'border-2 border-accent')}>
                                                <div className="flex flex-wrap gap-1.5">
                                                    <TypeChip type={paper.type} />
                                                    {paper.pastPaper && <Chip tone="caution" icon={false}>Past paper</Chip>}
                                                    {(paper.examTypes ?? []).slice(0, 1).map(et => <Chip key={et} icon={false}>{et}</Chip>)}
                                                    {isSelected && <Chip tone="positive">Added</Chip>}
                                                </div>
                                                <h3 className="font-serif text-step-1 font-bold text-ink [overflow-wrap:anywhere]">{paper.name}</h3>
                                                {paper.description && <p className="line-clamp-2 text-step--1 text-ink-soft">{paper.description}</p>}
                                                <div className="mt-auto flex items-center justify-between gap-2 border-t border-line pt-3">
                                                    <span className="text-step-0 text-ink-soft">{creditWord(asCredits(pricePerPaper))}</span>
                                                    <Button
                                                        variant={isSelected ? 'secondary' : 'primary'}
                                                        disabled={isDisabled}
                                                        onClick={toggle}
                                                        aria-label={`${isSelected ? 'Remove' : 'Add'} ${paper.name}`}
                                                    >
                                                        {isSelected ? 'Remove' : 'Add'}
                                                    </Button>
                                                </div>
                                            </Card>
                                        </li>
                                    );
                                })}
                            </ul>
                        )}

                        <Pager page={currentPage - 1} pageSize={PAGE_SIZE} total={totalPapers} onPage={p => setCurrentPage(p + 1)} label="Paper pages" />
                    </div>

                    <aside className="v2s-two-col-aside flex min-w-0 flex-col gap-4" aria-label="Your bundle">
                        <Card className="flex flex-col gap-3 p-4">
                            <div>
                                <h2 className="font-serif text-step-2 font-bold text-ink [overflow-wrap:anywhere]">{bundle.name}</h2>
                                {bundle.description && <p className="text-step--1 text-ink-soft">{bundle.description}</p>}
                            </div>
                            <div>
                                <p className="mb-1 text-step--1 font-semibold text-ink-soft">{selectedCount} of {MAX_PAPERS} papers selected</p>
                                <div className="flex gap-1" aria-hidden="true">
                                    {Array.from({ length: MAX_PAPERS }, (_, i) => (
                                        <span key={i} className={cx('h-2 flex-1 rounded-t-pill', i < selectedCount ? 'bg-accent' : 'border border-line-strong bg-surface-sunken')} />
                                    ))}
                                </div>
                            </div>
                            <dl className="border-t border-line pt-3">
                                <div className="flex justify-between gap-2 text-step-0 text-ink-soft">
                                    <dt>Papers</dt>
                                    <dd>{selectedCount} &times; {creditWord(asCredits(pricePerPaper))}</dd>
                                </div>
                                <div className="flex justify-between gap-2 text-step-2 font-bold text-ink">
                                    <dt>Total</dt>
                                    <dd className="tabular-nums">{creditWord(asCredits(totalPrice))}</dd>
                                </div>
                            </dl>
                        </Card>

                        {selectedCount > 0 && (
                            <Card className="p-4">
                                <h3 className="mb-2 font-semibold text-ink">Selected papers</h3>
                                <ul>
                                    {Array.from(selectedPapers).map(id => {
                                        const name = selectedDetails[id]?.name ?? `Paper ${id}`;
                                        return (
                                            <li key={id} className="flex items-center justify-between gap-2 border-t border-line py-1 text-step--1">
                                                <span className="min-w-0 text-ink [overflow-wrap:anywhere]">{name}</span>
                                                <Button variant="quiet" onClick={() => handleRemovePaper(id)} aria-label={`Remove ${name} from the bundle`}>
                                                    Remove
                                                </Button>
                                            </li>
                                        );
                                    })}
                                </ul>
                            </Card>
                        )}

                        <Button size="lg" onClick={handlePurchaseClick} disabled={selectedCount === 0}>
                            {selectedCount === 0 ? 'Select papers to continue' : `Buy for ${creditWord(asCredits(totalPrice))}`}
                        </Button>
                        <Button variant="danger" onClick={() => setConfirmDelete(true)}>Delete draft</Button>
                    </aside>
                </div>
            )}

            <Sheet open={showCreate} onClose={() => setShowCreate(false)} title="Name your bundle">
                <form onSubmit={handleCreateBundle} noValidate className="flex flex-col gap-3">
                    <Input
                        label="Bundle name"
                        placeholder="For example, A/L Chemistry revision pack"
                        value={bundleName}
                        maxLength={100}
                        error={nameError || undefined}
                        onChange={e => { setBundleName(e.target.value); setNameError(''); }}
                    />
                    <TextAreaField
                        label="Description (optional)"
                        placeholder="What are you preparing for?"
                        value={bundleDescription}
                        rows={3}
                        maxLength={500}
                        onChange={e => setBundleDescription(e.target.value)}
                    />
                    <Button type="submit" loading={creating} loadingLabel="Creating">Create bundle</Button>
                </form>
            </Sheet>

            <Sheet open={confirmDelete} onClose={() => setConfirmDelete(false)} title="Delete this bundle draft?">
                <p className="mb-4 text-step-0 text-ink">This permanently removes your draft and all selected papers.</p>
                <div className="flex flex-wrap justify-end gap-2">
                    <Button variant="secondary" onClick={() => setConfirmDelete(false)}>Keep draft</Button>
                    <Button variant="danger" onClick={handleDeleteBundle}>Delete draft</Button>
                </div>
            </Sheet>

            {bundle && (
                <CreditCheckout
                    visible={showPayment}
                    credits={asCredits(totalPrice)}
                    description={`Custom Bundle: ${bundle.name} (${selectedCount} paper${selectedCount !== 1 ? 's' : ''})`}
                    order={{ kind: 'CUSTOM_BUNDLE', customBundleId: bundle.id }}
                    onClose={() => setShowPayment(false)}
                />
            )}
        </>
    );
}
