'use client';

import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { communityService, type CommunityMe } from '@/services/communityService';

/** Who the viewer is here. `me` stays null for visitors. */
export function useCommunityMe() {
  const { user, loading } = useAuth();
  const [me, setMe] = useState<CommunityMe | null>(null);
  const load = useCallback(() => {
    communityService.me().then(setMe).catch(() => setMe(null));
  }, []);
  useEffect(() => {
    if (!loading && user) load();
    if (!loading && !user) setMe(null);
  }, [loading, user, load]);
  return { user, loading, me, setMe, reload: load };
}
