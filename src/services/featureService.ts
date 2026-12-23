'use client';

import { useEffect, useState } from 'react';
import apiClient from '@/utils/apiClient';
import { request } from './apiErrors';

export interface Features {
  video: boolean;
  noteChat: boolean;
  beta: boolean;
}

const NONE: Features = { video: false, noteChat: false, beta: false };
let cached: Promise<Features> | null = null;

/** What this server has switched on. Asked once per page load; any failure means "nothing extra". */
export const featureService = {
  get: (): Promise<Features> => {
    if (!cached) {
      cached = request<Features>(() => apiClient.get('/api/features', { silent: true })).catch(() => {
        cached = null;
        return NONE;
      });
    }
    return cached;
  },
  /** For tests. */
  reset: () => {
    cached = null;
  },
};

/** The server's switches, {@code NONE} until they arrive. */
export function useFeatures(): Features {
  const [f, setF] = useState<Features>(NONE);
  useEffect(() => {
    let live = true;
    featureService.get().then((x) => live && setF(x));
    return () => { live = false; };
  }, []);
  return f;
}

/** Video buttons: on when the server says so, or when a build forces it with NEXT_PUBLIC_AI_VIDEO=1. */
export function useVideoOn(): boolean {
  const f = useFeatures();
  return process.env.NEXT_PUBLIC_AI_VIDEO === '1' || f.video;
}
