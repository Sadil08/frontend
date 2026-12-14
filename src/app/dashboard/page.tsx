"use client";

import React, { useEffect, useState } from 'react';

import StudentPage from '@/components/v2student/legacy/StudentPage';
import { Busy, Empty, PageHead, Section, Stat } from '@/components/v2student/legacy/kit';
import { Button, Callout, useToast } from '@/ui/v2';
import { LinkButton as ButtonLink } from '@/components/v2student/legacy/LinkButton';
import { useAuth } from '@/context/AuthContext';
import { BundleCard } from '@/components/BundleCard';
import { CustomBundleCard } from '@/components/CustomBundleCard';
import { bundleService } from '@/services/bundleService';
import { customBundleService, CustomBundleDto } from '@/services/customBundleService';
import { StudentBundleAccess } from '@/types';

/**
 * Dashboard Page
 * Student dashboard showing purchased bundles
 */
function Dashboard() {
  const { user } = useAuth();
  const toast = useToast();
  const [bundles, setBundles] = useState<StudentBundleAccess[]>([]);
  const [customBundles, setCustomBundles] = useState<CustomBundleDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      setError(null);
      const [standardBundles, myCustomBundles] = await Promise.all([
        bundleService.getMyBundles(),
        customBundleService.getMyBundles()
      ]);
      setBundles(standardBundles);
      setCustomBundles(myCustomBundles);
    } catch (err: any) {
      console.error('Error fetching dashboard data:', err);
      setError(err.response?.data?.message || err.message || 'Failed to load dashboard data');
      toast.push({ tone: 'pen', title: 'Failed to load your bundles' });
    } finally {
      setLoading(false);
    }
  };

  const none = !loading && !error && bundles.length === 0 && customBundles.length === 0;
  return (
    <>
      <PageHead
        title="My bundles"
        lead={`Welcome back, ${user?.name || 'student'}. Open a bundle to attempt its papers.`}
        actions={<ButtonLink href="/bundles" variant="secondary">Browse more bundles</ButtonLink>}
      />

      {!loading && bundles.length > 0 ? (
        <div role="group" aria-label="Totals" className="mb-8 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Stat label="Total bundles" value={bundles.length + customBundles.length} />
          <Stat label="Total papers" value={bundles.reduce((sum, b) => sum + b.paperCount, 0) + customBundles.reduce((sum, b) => sum + b.paperIds.length, 0)} />
        </div>
      ) : null}

      {loading ? <Busy label="Loading your bundles" /> : null}

      {error && !loading ? (
        <Callout tone="pen" title="Failed to load your bundles">
          <p>{error}</p>
          <Button variant="secondary" className="mt-3" onClick={fetchData}>Try again</Button>
        </Callout>
      ) : null}

      {none ? (
        <Empty title="No bundles yet" href="/bundles" action="Browse bundles">
          You have not purchased any bundles yet. Browse the collection to find papers that match your goals, or build your own.
        </Empty>
      ) : null}

      {!loading && !error && customBundles.length > 0 ? (
        <Section title="My custom bundles" aside={<ButtonLink href="/bundles/create-custom" variant="quiet">Create another</ButtonLink>}>
          <ul className="v2s-grid-cards">
            {customBundles.map((bundle) => (
              <li key={bundle.id}><CustomBundleCard bundle={bundle} /></li>
            ))}
          </ul>
        </Section>
      ) : null}

      {!loading && !error && bundles.length > 0 ? (
        <Section title="Purchased bundles">
          <ul className="v2s-grid-cards">
            {bundles.map((bundleAccess) => (
              <li key={bundleAccess.accessId}><BundleCard bundleAccess={bundleAccess} /></li>
            ))}
          </ul>
        </Section>
      ) : null}
    </>
  );
}

export default function DashboardPage() {
  return (
    <StudentPage>
      <Dashboard />
    </StudentPage>
  );
}
