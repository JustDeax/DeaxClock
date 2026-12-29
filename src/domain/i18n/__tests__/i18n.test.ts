import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SUPPORTED_LOCALES } from '../../settings';
import {
  TRANSLATIONS,
  en,
  getIntlLocaleTag,
  localizeBuiltInTimerLabel,
  ru,
  t,
  type TranslationKey,
} from '../index';

const SRC_ROOT = resolve(process.cwd(), 'src');

function extractPlaceholders(template: string): string[] {
  const matches = template.match(/\{\{(\w+)\}\}/g) ?? [];
  return [...new Set(matches)].sort();
}

function collectRuntimeSourceContents(dir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir)) {
    const fullPath = join(dir, entry);
    const stats = statSync(fullPath);
    if (stats.isDirectory()) {
      if (entry === '__tests__') {
        continue;
      }
      results.push(...collectRuntimeSourceContents(fullPath));
    } else if (
      (entry.endsWith('.ts') || entry.endsWith('.tsx')) &&
      !fullPath.endsWith(join('i18n', 'en.ts')) &&
      !fullPath.endsWith(join('i18n', 'ru.ts'))
    ) {
      results.push(readFileSync(fullPath, 'utf-8'));
    }
  }
  return results;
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
        expect(
          value.trim().length,
          `${locale}.${key} must not be empty`,
        ).toBeGreaterThan(0);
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

  it('ensures every translation key in en is referenced in src/', () => {
    const allRuntimeSource = collectRuntimeSourceContents(SRC_ROOT).join('\n');
    const keys = Object.keys(en) as TranslationKey[];
    const unusedKeys = keys.filter(
      (key) =>
        !allRuntimeSource.includes(`'${key}'`) &&
        !allRuntimeSource.includes(`"${key}"`),
    );

    expect(unusedKeys).toEqual([]);
  });

  it('avoids technical IANA and Open-Meteo jargon in user-facing dictionaries', () => {
    const forbiddenPattern = /\b(?:IANA|Open-Meteo)\b/i;
    const violations: string[] = [];

    for (const locale of SUPPORTED_LOCALES) {
      const dict = TRANSLATIONS[locale];
      for (const key of Object.keys(en) as TranslationKey[]) {
        const value = dict[key];
        if (forbiddenPattern.test(value)) {
          violations.push(`${locale}.${key}: "${value}"`);
        }
      }
    }

    expect(violations).toEqual([]);
  });

  it('interpolates parameters cleanly in English and Russian', () => {
    expect(t('en', 'nav.worldClock')).toBe('World Clock');
    expect(t('ru', 'nav.worldClock')).toBe('Мировое время');
    expect(t('en', 'settings.theme.amoled')).toBe('AMOLED');
    expect(t('ru', 'settings.theme.amoled')).toBe('AMOLED');
    expect(t('en', 'settings.aboutDescription')).toContain('\n\n');
    expect(t('ru', 'settings.aboutDescription')).toContain('\n\n');

    expect(t('en', 'worldClock.searchResultsHeading', { count: 7 })).toBe(
      'Found (7)',
    );
    expect(t('ru', 'worldClock.searchResultsHeading', { count: 7 })).toBe(
      'Найдено (7)',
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

  it('localizes built-in timer preset labels while preserving custom user names', () => {
    expect(localizeBuiltInTimerLabel('ru', 'Quick Break')).toBe(
      'Короткий перерыв',
    );
    expect(localizeBuiltInTimerLabel('ru', 'Focus Sprint')).toBe(
      'Фокус-спринт',
    );
    expect(localizeBuiltInTimerLabel('ru', 'Deep Work')).toBe(
      'Глубокая работа',
    );
    expect(localizeBuiltInTimerLabel('ru', 'Timer')).toBe('Таймер');

    expect(localizeBuiltInTimerLabel('en', 'Quick Break')).toBe('Quick Break');
    expect(localizeBuiltInTimerLabel('en', 'Focus Sprint')).toBe(
      'Focus Sprint',
    );
    expect(localizeBuiltInTimerLabel('en', 'Deep Work')).toBe('Deep Work');
    expect(localizeBuiltInTimerLabel('en', 'Timer')).toBe('Timer');

    expect(localizeBuiltInTimerLabel('ru', 'Чай с мятой')).toBe('Чай с мятой');
    expect(localizeBuiltInTimerLabel('ru', 'Morning Stretch')).toBe(
      'Morning Stretch',
    );
    expect(localizeBuiltInTimerLabel('ru', null)).toBeNull();
  });

  it('maps AppLocale to standard BCP-47 Intl locale tags', () => {
    expect(getIntlLocaleTag('en')).toBe('en-US');
    expect(getIntlLocaleTag('ru')).toBe('ru-RU');
  });
});
