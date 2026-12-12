'use client';

import { useEffect, useState } from 'react';
import { API_URL } from '@/utils/apiUrl';

/** The one place the product name, tagline, support address and domain live (see product/SPEC.md). */
export interface Brand {
  name: string;
  tagline: string;
  supportEmail: string;
  domain: string;
}

export const DEFAULT_BRAND: Brand = {
  name: 'Edify',
  tagline: 'Get your exam papers marked, and learn from every mistake.',
  supportEmail: 'support@edifylabs.app',
  domain: 'edifylabs.app',
};

/** Merge a (possibly partial or malformed) server answer over the defaults. */
export function mergeBrand(data: unknown): Brand {
  if (!data || typeof data !== 'object') return DEFAULT_BRAND;
  const d = data as Record<string, unknown>;
  const pick = (key: keyof Brand) =>
    typeof d[key] === 'string' && (d[key] as string).trim() ? (d[key] as string) : DEFAULT_BRAND[key];
  return {
    name: pick('name'),
    tagline: pick('tagline'),
    supportEmail: pick('supportEmail'),
    domain: pick('domain'),
  };
}

let cached: Promise<Brand> | null = null;

/** GET /api/public/brand; falls back to the defaults on any failure. Cached per page load. */
export function fetchBrand(fetchImpl: typeof fetch = fetch): Promise<Brand> {
  if (!cached) {
    cached = fetchImpl(`${API_URL}/api/public/brand`)
      .then((r) => (r.ok ? r.json() : null))
      .then(mergeBrand)
      .catch(() => DEFAULT_BRAND);
  }
  return cached;
}

/** Test helper: forget the cached answer. */
export function resetBrandCache(): void {
  cached = null;
}

/** Brand for components. Starts as the defaults, updates when the server answers. */
export function useBrand(): Brand {
  const [brand, setBrand] = useState<Brand>(DEFAULT_BRAND);
  useEffect(() => {
    let live = true;
    fetchBrand().then((b) => {
      if (live) setBrand(b);
    });
    return () => {
      live = false;
    };
  }, []);
  return brand;
}
