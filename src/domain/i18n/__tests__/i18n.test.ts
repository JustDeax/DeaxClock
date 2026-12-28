import { describe, expect, it } from 'vitest';
import { SUPPORTED_LOCALES } from '../../settings';
import {
  TRANSLATIONS,
  en,
  getIntlLocaleTag,
  ru,
  t,
  type TranslationKey,
} from '../index';

function extractPlaceholders(template: string): string[] {
  const matches = template.match(/\{\{(\w+)\}\}/g) ?? [];
  return [...new Set(matches)].sort();
}

describe('domain/i18n', () => {
  it('maintains identical keys across en and ru with no empty translations', () => {
    const enKeys = Object.keys(en).sort();
    const ruKeys = Object.keys(ru).sort();

    expect(ruKeys).toEqual(enKeys);
    expect(enKeys.length).toBeGreaterThan(100);

    for (const locale of SUPPORTED_LOCALES) {
      const dict = TRANSLATIONS[locale];
      for (const key of enKeys as TranslationKey[]) {
        const value = dict[key];
        expect(typeof value).toBe('string');
        expect(value.trim().length, `${locale}.${key} must not be empty`).toBeGreaterThan(0);
      }
    }
  });

  it('preserves exact placeholder parity between en and ru dictionaries', () => {
    const keys = Object.keys(en) as TranslationKey[];
    for (const key of keys) {
      const enPlaceholders = extractPlaceholders(en[key]);
      const ruPlaceholders = extractPlaceholders(ru[key]);
      expect(
        ruPlaceholders,
        `Placeholder mismatch for key "${key}"`,
      ).toEqual(enPlaceholders);
    }
  });

  it('interpolates parameters cleanly in English and Russian', () => {
    expect(t('en', 'nav.worldClock')).toBe('World Clock');
    expect(t('ru', 'nav.worldClock')).toBe('Мировое время');
    expect(t('en', 'settings.theme.amoled')).toBe('AMOLED');
    expect(t('ru', 'settings.theme.amoled')).toBe('AMOLED');
    expect(t('en', 'settings.aboutDescription')).toContain('\n\n');
    expect(t('ru', 'settings.aboutDescription')).toContain('\n\n');

    expect(t('en', 'worldClock.searchResultsHeading', { count: 7 })).toBe(
      'Search Results (7)',
    );
    expect(t('ru', 'worldClock.searchResultsHeading', { count: 7 })).toBe(
      'Результаты поиска (7)',
    );

    expect(
      t('en', 'pomodoro.cycleAria', { current: 2, total: 4 }),
    ).toBe('Cycle 2 of 4');
    expect(
      t('ru', 'pomodoro.cycleAria', { current: 2, total: 4 }),
    ).toBe('Цикл 2 из 4');

    // Missing parameter leaves placeholder token intact without throwing
    expect(t('en', 'alert.snoozeMinutes', {})).toBe('Snooze ({{minutes}} min)');
  });

  it('maps AppLocale to standard BCP-47 Intl locale tags', () => {
    expect(getIntlLocaleTag('en')).toBe('en-US');
    expect(getIntlLocaleTag('ru')).toBe('ru-RU');
  });
});
