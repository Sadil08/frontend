'use client';

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { useI18n } from '@/i18n';
import { IconButton } from './IconButton';
import { Icon } from './icons';
import { SegmentedControl } from './SegmentedControl';
import { uiSettings, useUiSettings, type ThemePref } from './settings';

const THEMES = [
  { value: 'day' as const, key: 'menu.day' as const, icon: <Icon name="sun" size={16} /> },
  { value: 'night' as const, key: 'menu.night' as const, icon: <Icon name="moon" size={16} /> },
  { value: 'auto' as const, key: 'menu.auto' as const, icon: <Icon name="auto" size={16} /> },
];

/** Theme choice on its own, so the workspace toolbar and landing header can reuse it (UI-PLAN decision 9). */
export function ThemeSwitch({ className }: { className?: string }) {
  const s = useUiSettings();
  const { t } = useI18n();
  const options = THEMES.map(({ key, ...o }) => ({ ...o, label: t(key) }));
  return <SegmentedControl<ThemePref> label={t('menu.theme')} options={options} value={s.theme} onChange={uiSettings.setTheme} className={className} />;
}

/** Account button + popover: theme (Day / Night / Auto, Day by default), reduced-motion setting, and caller-supplied items. */
export function AccountMenu({ children, name = 'Account' }: { children?: ReactNode; name?: string }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const id = useId();
  const s = useUiSettings();
  const { t } = useI18n();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        btn.current?.focus();
      }
    };
    const onDown = (e: PointerEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onDown);
    };
  }, [open]);

  return (
    <div ref={wrap} className="relative">
      <IconButton ref={btn} label={name} icon={<Icon name="user" />} tone="bordered" aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => setOpen((o) => !o)} />
      {open ? (
        <div id={id} role="dialog" aria-label={name} className="absolute right-0 top-full z-30 mt-2 flex w-[min(20rem,calc(100vw-1.5rem))] flex-col gap-4 rounded-t-lg border border-line bg-surface-raised p-4 text-ink shadow-t-2">
          <div className="flex flex-col gap-2">
            <p className="text-step--1 font-semibold text-ink-soft">{t('menu.appearance')}</p>
            <ThemeSwitch className="w-full" />
          </div>
          <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-3 text-step-0">
            <span>{t('menu.reduceMotion')}</span>
            <input
              type="checkbox"
              role="switch"
              className="v2-focus h-6 w-6 accent-[rgb(var(--c-accent))]"
              checked={s.motion === 'reduce'}
              onChange={(e) => uiSettings.setMotion(e.target.checked ? 'reduce' : 'system')}
            />
          </label>
          {children ? <div className="flex flex-col gap-1 border-t border-line pt-3">{children}</div> : null}
        </div>
      ) : null}
    </div>
  );
}
