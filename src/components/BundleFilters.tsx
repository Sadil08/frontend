"use client";

import React, { useState, useEffect } from 'react';
import { BundleFilterParams, getSubjects, getLessons, getExamTypes } from '@/services/bundleService';
import { SubjectDto, LessonDto, ExamType } from '@/types';
import { Button, Card, Icon, Sheet } from '@/ui/v2';
import { CheckField, SelectField } from '@/components/v2student/legacy/kit';
import { Input } from '@/ui/v2/Input';

interface BundleFiltersProps {
    filters: BundleFilterParams;
    onFilterChange: (filters: BundleFilterParams) => void;
    onClearFilters: () => void;
    /** Narrow layouts show the filters in a sheet behind one button instead of beside the list. */
    isMobile?: boolean;
}

/** Filter panel for paper bundles: type, exam, subject, lesson, past papers, price range. Plain labelled controls. */
export const BundleFilters: React.FC<BundleFiltersProps> = ({ filters, onFilterChange, onClearFilters, isMobile = false }) => {
    const [open, setOpen] = useState(false);
    const [subjects, setSubjects] = useState<SubjectDto[]>([]);
    const [allLessons, setAllLessons] = useState<LessonDto[]>([]);
    const [examTypes, setExamTypes] = useState<ExamType[]>([]);
    const [minP, setMinP] = useState('');
    const [maxP, setMaxP] = useState('');

    useEffect(() => {
        Promise.all([getSubjects(), getLessons(), getExamTypes()])
            .then(([s, l, e]) => {
                setSubjects(s);
                setAllLessons(l);
                setExamTypes(e);
            })
            .catch((error) => console.error('Failed to fetch filter data:', error));
    }, []);

    // keep the price boxes in step with the URL
    useEffect(() => {
        setMinP(filters.minPrice !== undefined ? String(filters.minPrice) : '');
        setMaxP(filters.maxPrice !== undefined ? String(filters.maxPrice) : '');
    }, [filters.minPrice, filters.maxPrice]);

    const lessons = filters.subjectId ? allLessons.filter((l) => l.subjectId === filters.subjectId) : [];
    const num = (v: string) => (v.trim() === '' || Number.isNaN(Number(v)) ? undefined : Math.max(0, Number(v)));
    const set = (patch: Partial<BundleFilterParams>) => onFilterChange({ ...filters, ...patch });
    const pick = (v: string) => (v === '' ? undefined : Number(v));

    // page/size are pagination, not user-selected filters
    const activeFilterCount = Object.entries(filters).filter(([k, v]) => k !== 'page' && k !== 'size' && v !== undefined && v !== null && v !== '').length;

    const body = (
        <form
            className="flex flex-col gap-4"
            aria-label="Filter bundles"
            onSubmit={(e) => {
                e.preventDefault();
                set({ minPrice: num(minP), maxPrice: num(maxP) });
                setOpen(false);
            }}
        >
            <SelectField label="Paper type" placeholder="All types" value={filters.type ?? ''} onChange={(e) => set({ type: (e.target.value || undefined) as BundleFilterParams['type'] })} options={[{ value: 'MCQ', label: 'Multiple choice' }, { value: 'ESSAY', label: 'Essay' }, { value: 'MIXED', label: 'Mixed' }]} />
            <SelectField label="Exam type" placeholder="All exams" value={filters.examTypeId ?? ''} onChange={(e) => set({ examTypeId: pick(e.target.value) })} options={examTypes.map((x) => ({ value: x.id, label: x.name }))} />
            <SelectField label="Subject" placeholder="All subjects" value={filters.subjectId ?? ''} onChange={(e) => onFilterChange({ ...filters, subjectId: pick(e.target.value), lessonId: undefined })} options={subjects.map((x) => ({ value: x.id, label: x.name }))} />
            <SelectField label="Lesson" placeholder={filters.subjectId ? 'All lessons' : 'Choose a subject first'} disabled={!filters.subjectId} value={filters.lessonId ?? ''} onChange={(e) => set({ lessonId: pick(e.target.value) })} options={lessons.map((x) => ({ value: x.id, label: x.name }))} />
            <CheckField label="Past papers only" checked={!!filters.isPastPaper} onChange={(e) => set({ isPastPaper: e.target.checked ? true : undefined })} />
            <fieldset className="flex flex-col gap-2">
                <legend className="text-step-0 font-semibold text-ink">Price range (USD)</legend>
                <div className="grid grid-cols-2 gap-3">
                    <Input label="From" type="number" inputMode="decimal" min={0} value={minP} onChange={(e) => setMinP(e.target.value)} />
                    <Input label="To" type="number" inputMode="decimal" min={0} value={maxP} onChange={(e) => setMaxP(e.target.value)} />
                </div>
            </fieldset>
            <Button type="submit">Apply price</Button>
            {activeFilterCount > 0 ? (
                <Button
                    variant="danger"
                    onClick={() => {
                        onClearFilters();
                        setOpen(false);
                    }}
                >
                    Clear all filters ({activeFilterCount})
                </Button>
            ) : null}
        </form>
    );

    if (isMobile) {
        return (
            <>
                <Button variant="secondary" className="w-full sm:w-auto" onClick={() => setOpen(true)} aria-haspopup="dialog">
                    <Icon name="settings" size={18} />
                    Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
                </Button>
                <Sheet open={open} onClose={() => setOpen(false)} title="Filter bundles">
                    {body}
                </Sheet>
            </>
        );
    }

    return (
        <Card>
            <h2 className="mb-4 font-serif text-step-1 font-bold text-ink">
                Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
            </h2>
            {body}
        </Card>
    );
};

export default BundleFilters;
