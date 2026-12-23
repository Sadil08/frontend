"use client";

export const dynamic = 'force-dynamic';

import { useState, useMemo, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import StudentPage from '@/components/v2student/legacy/StudentPage';
import { Busy, Empty, FilterChip, PageHead, Pager, Section } from '@/components/v2student/legacy/kit';
import { Button } from '@/ui/v2';
import { Callout } from '@/ui/v2/Callout';
import { LinkButton as ButtonLink } from '@/components/v2student/legacy/LinkButton';
import { Input } from '@/ui/v2/Input';
import { PublicBundleCard } from '@/components/PublicBundleCard';
import BundleFilters from '@/components/BundleFilters';
import { useBundles } from '@/hooks/useBundles';
import { useAuth } from '@/context/AuthContext';
import { BundleFilterParams, bundleService } from '@/services/bundleService';
import { PublicCustomBundleCard } from '@/components/PublicCustomBundleCard';
import { customBundleService, CustomBundleDto } from '@/services/customBundleService';

// Quick-filter pill definitions — edit labels/values to match your exam types in the backend
const QUICK_FILTERS: { label: string; filter: Partial<BundleFilterParams> }[] = [
  { label: 'All Bundles',   filter: {} },
  { label: 'Past Papers',   filter: { isPastPaper: true } },
  { label: 'MCQ',           filter: { type: 'MCQ' } },
  { label: 'Essay',         filter: { type: 'ESSAY' } },
  { label: 'Mixed',         filter: { type: 'MIXED' } },
];

function BundlesContent() {
  const { user } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isMobile, setIsMobile] = useState(false);
  const [communityBundles, setCommunityBundles] = useState<CustomBundleDto[]>([]);
  const [searchInput, setSearchInput] = useState('');
  const [ownedIds, setOwnedIds] = useState<Set<number>>(new Set());

  // Bundles the signed-in student already owns (shown as "Owned" instead of "Add to Cart").
  useEffect(() => {
    if (!user) { setOwnedIds(new Set()); return; }
    bundleService.getMyBundles()
      .then(mine => setOwnedIds(new Set(mine.map(b => b.bundleId))))
      .catch(() => setOwnedIds(new Set()));
  }, [user]);

  // Parse filters from URL
  const filters: BundleFilterParams = useMemo(() => {
    const params: BundleFilterParams = {};
    const page = searchParams.get('page');
    params.page = page ? parseInt(page) : 0;

    const size = searchParams.get('size');
    params.size = size ? parseInt(size) : 12;

    const type = searchParams.get('type');
    if (type === 'MCQ' || type === 'ESSAY' || type === 'MIXED') params.type = type;

    const examTypeId = searchParams.get('examTypeId');
    if (examTypeId) params.examTypeId = parseInt(examTypeId);

    const subjectId = searchParams.get('subjectId');
    if (subjectId) params.subjectId = parseInt(subjectId);

    const lessonId = searchParams.get('lessonId');
    if (lessonId) params.lessonId = parseInt(lessonId);

    const isPastPaper = searchParams.get('isPastPaper');
    if (isPastPaper === 'true') params.isPastPaper = true;

    const minPrice = searchParams.get('minPrice');
    if (minPrice) params.minPrice = parseFloat(minPrice);

    const maxPrice = searchParams.get('maxPrice');
    if (maxPrice) params.maxPrice = parseFloat(maxPrice);

    const name = searchParams.get('name');
    if (name) params.name = name;

    return params;
  }, [searchParams]);

  // Sync search input with URL
  useEffect(() => {
    setSearchInput(filters.name || '');
  }, [filters.name]);

  useEffect(() => {
    customBundleService.getPublicBundles()
      .then(data => setCommunityBundles(data))
      .catch(err => console.error('Failed to load community bundles', err));
  }, []);

  const updateFilters = (newFilters: Partial<BundleFilterParams>) => {
    const merged = { ...filters, ...newFilters };
    const params = new URLSearchParams();
    Object.entries(merged).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        params.set(key, value.toString());
      }
    });
    const qs = params.toString();
    router.push(qs ? `/bundles?${qs}` : '/bundles', { scroll: false });
  };

  const { bundles, total, loading, failed, retry } = useBundles(filters);

  const handleSearch = (q: string) => updateFilters({ name: q || undefined, page: 0 });
  const handleFilterChange = (newFilters: BundleFilterParams) => updateFilters({ ...newFilters, page: 0 });
  const handleClearFilters = () => router.push('/bundles');

  // Active filter count (exclude pagination keys)
  const activeFilterCount = Object.entries(filters).filter(
    ([k, v]) => !['page', 'size'].includes(k) && v !== undefined && v !== null && v !== ''
  ).length;

  // Which quick-filter pill is active?
  const activeQuickFilter = QUICK_FILTERS.findIndex(qf => {
    const entries = Object.entries(qf.filter);
    if (entries.length === 0) return activeFilterCount === 0;
    return entries.every(([k, v]) => (filters as any)[k] === v) && activeFilterCount === entries.length;
  });

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 1100);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  return (
    <>
      <PageHead
        title="Bundles"
        lead="Past papers, multiple choice drills and essay practice, bundled. Find what you need, add it to your cart."
        actions={
          user ? <ButtonLink href="/bundles/create-custom" variant="secondary">Build a custom bundle</ButtonLink> : <ButtonLink href="/register">Get started free</ButtonLink>
        }
      />

      <form
        role="search"
        aria-label="Search bundles"
        className="mb-4 flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          handleSearch(searchInput);
        }}
      >
        <div className="min-w-0 flex-1 basis-64">
          <Input label="Search bundles by name" type="search" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} placeholder="e.g. Pure Maths" />
        </div>
        <Button type="submit">Search</Button>
        {searchInput ? (
          <Button variant="quiet" onClick={() => { setSearchInput(''); handleSearch(''); }}>Clear search</Button>
        ) : null}
      </form>

      <div role="group" aria-label="Quick filters" id="bundles" className="mb-6 flex flex-wrap gap-2">
        {QUICK_FILTERS.map((qf, i) => (
          <button
            key={qf.label}
            type="button"
            aria-pressed={activeQuickFilter === i}
            // A pill replaces all filters. (Clearing first and merging afterwards kept the old ones.)
            onClick={() => {
              const qs = new URLSearchParams(Object.entries(qf.filter).map(([k, v]) => [k, String(v)])).toString();
              router.push(qs ? `/bundles?${qs}` : '/bundles', { scroll: false });
            }}
            className={`v2-focus v2-state min-h-[44px] rounded-t-pill border px-4 text-step-0 font-semibold ${
              activeQuickFilter === i ? 'border-accent bg-accent-soft text-accent-strong' : 'border-line-strong bg-surface-raised text-ink hover:bg-surface-sunken'
            }`}
          >
            {qf.label}
          </button>
        ))}
      </div>

      <div className="v2s-filters-col">
        <div>
          <BundleFilters filters={filters} onFilterChange={handleFilterChange} onClearFilters={handleClearFilters} isMobile={isMobile} />
        </div>

        <div className="min-w-0">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-serif text-step-2 font-bold text-ink">{activeFilterCount > 0 ? 'Filtered results' : 'All study bundles'}</h2>
              {!loading ? (
                <p role="status" className="text-step--1 text-ink-soft">
                  {total > 0 ? `${total} bundle${total !== 1 ? 's' : ''} found${filters.name ? ` for "${filters.name}"` : ''}` : 'No bundles match your search'}
                </p>
              ) : null}
            </div>
            {activeFilterCount > 0 ? (
              <div className="flex flex-wrap items-center gap-2">
                {filters.name ? <FilterChip label={`"${filters.name}"`} onRemove={() => updateFilters({ name: undefined, page: 0 })} /> : null}
                {filters.type ? <FilterChip label={filters.type} onRemove={() => updateFilters({ type: undefined, page: 0 })} /> : null}
                {filters.isPastPaper ? <FilterChip label="Past papers" onRemove={() => updateFilters({ isPastPaper: undefined, page: 0 })} /> : null}
                <Button variant="quiet" onClick={handleClearFilters}>Clear all</Button>
              </div>
            ) : null}
          </div>

          {loading ? (
            <Busy label="Loading bundles" />
          ) : failed ? (
            <Callout tone="pen" title="We could not load the bundles">
              Something went wrong on our side, not because nothing matches. Please try again.
              <div className="mt-3"><Button variant="secondary" onClick={retry}>Try again</Button></div>
            </Callout>
          ) : bundles.length > 0 ? (
            <>
              <ul className="v2s-grid-cards" aria-label="Bundles">
                {bundles.map((bundle) => (
                  <li key={bundle.id}><PublicBundleCard bundle={bundle} owned={ownedIds.has(bundle.id)} /></li>
                ))}
              </ul>
              <Pager
                page={filters.page || 0}
                pageSize={filters.size || 12}
                total={total}
                label="Bundle pages"
                onPage={(p) => {
                  updateFilters({ page: p });
                  window.scrollTo({ top: 0 });
                }}
              />
            </>
          ) : (
            <Empty title="No bundles found">
              {activeFilterCount > 0 ? 'Try broadening your search or clearing some filters.' : 'No bundles are currently available.'}
            </Empty>
          )}

          {communityBundles.length > 0 ? (
            <Section className="mt-8" title="Community bundles" aside={<span className="text-step--1 text-ink-soft">Made by students</span>}>
              <ul className="v2s-grid-cards">
                {communityBundles.map((bundle) => (
                  <li key={bundle.id}><PublicCustomBundleCard bundle={bundle} /></li>
                ))}
              </ul>
            </Section>
          ) : null}
        </div>
      </div>
    </>
  );
}

export default function BundlesPage() {
  return (
    <StudentPage access="any">
      <Suspense fallback={<Busy label="Loading bundles" />}>
        <BundlesContent />
      </Suspense>
    </StudentPage>
  );
}
