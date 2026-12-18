'use client';

import { useSyncExternalStore } from 'react';
import { en, type MessageKey, type Messages } from './messages/en';
import { es } from './messages/es';
import { ptBR } from './messages/pt-BR';
import { fr } from './messages/fr';
import { it } from './messages/it';
import { ms } from './messages/ms';

export type { MessageKey } from './messages/en';

export const LOCALES = { en: 'English', es: 'Español', 'pt-BR': 'Português (Brasil)', fr: 'Français', it: 'Italiano', ms: 'Bahasa Melayu' } as const;
export type Locale = keyof typeof LOCALES;
export const MESSAGES: Record<Locale, Messages> = { en, es, 'pt-BR': ptBR, fr, it, ms };
const KEY = 'locale';

/** The switch stays hidden until the translations are checked and the other screens are translated. */
export const languageSwitchOn = () => process.env.NEXT_PUBLIC_LANGUAGES === '1';

const isLocale = (v: unknown): v is Locale => typeof v === 'string' && v in LOCALES;
const listeners = new Set<() => void>();

export function getLocale(): Locale {
  if (!languageSwitchOn() || typeof localStorage === 'undefined') return 'en';
  const v = localStorage.getItem(KEY);
  return isLocale(v) ? v : 'en';
}

export function setLocale(locale: Locale): void {
  localStorage.setItem(KEY, locale);
  document.documentElement.lang = locale;
  listeners.forEach((f) => f());
}

const subscribe = (f: () => void) => {
  listeners.add(f);
  return () => {
    listeners.delete(f);
  };
};

export function translate(locale: Locale, key: MessageKey, values?: Record<string, string | number>): string {
  const text = MESSAGES[locale][key] ?? en[key];
  return values ? text.replace(/\{(\w+)\}/g, (m, name) => (name in values ? String(values[name]) : m)) : text;
}

/** The server and the first paint are English; the saved language is applied right after. No provider needed. */
export function useI18n() {
  const locale = useSyncExternalStore<Locale>(subscribe, getLocale, () => 'en');
  return { locale, t: (key: MessageKey, values?: Record<string, string | number>) => translate(locale, key, values) };
}
