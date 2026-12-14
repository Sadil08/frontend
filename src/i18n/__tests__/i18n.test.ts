import { describe, expect, it } from 'vitest';
import { LOCALES, MESSAGES, translate, type Locale } from '..';
import { en } from '../messages/en';

const placeholders = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(',');

describe('translation files', () => {
  it.each(Object.keys(LOCALES) as Locale[])('%s has every English key, nothing extra, and the same placeholders', (locale) => {
    const m = MESSAGES[locale];
    expect(Object.keys(m).sort()).toEqual(Object.keys(en).sort());
    for (const [k, v] of Object.entries(en)) {
      const t = m[k as keyof typeof en];
      expect(t.trim(), k).not.toBe('');
      expect(placeholders(t), k).toBe(placeholders(v));
    }
  });
  it('fills placeholders and leaves unknown ones alone', () => {
    expect(translate('en', 'notes.questionLabel', { label: '3(b)' })).toBe('Question 3(b)');
    expect(translate('es', 'notes.updated', {})).toContain('{date}');
  });
});
