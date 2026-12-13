'use client';

import { useEffect, useState } from 'react';
import { IconButton } from '@/ui/v2/IconButton';
import { Icon } from '@/ui/v2/icons';
import { uiSettings, useUiSettings } from '@/ui/v2/settings';

/** The theme actually showing (Auto resolves through the OS), read from <html data-theme>, which bootstrap and ThemeSync keep right. */
export function useResolvedTheme(): 'day' | 'night' {
  const pref = useUiSettings().theme;
  const [theme, setTheme] = useState<'day' | 'night'>('day');
  useEffect(() => {
    const el = document.documentElement;
    const read = () => setTheme(el.getAttribute('data-theme') === 'night' ? 'night' : 'day');
    read();
    const mo = new MutationObserver(read);
    mo.observe(el, { attributes: true, attributeFilter: ['data-theme'] });
    return () => mo.disconnect();
  }, [pref]);
  return theme;
}

/** One-tap Day/Night switch for the public header. The full Auto / Day / Night choice lives in the account menu and the footer. */
export default function ThemeToggle() {
  const theme = useResolvedTheme();
  const next = theme === 'night' ? 'day' : 'night';
  return (
    <IconButton
      label={`Switch to ${next} theme`}
      icon={<Icon name={theme === 'night' ? 'sun' : 'moon'} />}
      tone="bordered"
      onClick={() => uiSettings.setTheme(next)}
      data-testid="theme-toggle"
    />
  );
}
