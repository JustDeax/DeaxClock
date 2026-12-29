import type { AppLocale } from '../settings/theme';
import { en, type TranslationDictionary, type TranslationKey } from './en';
import { ru } from './ru';

export type TranslationParams = Readonly<Record<string, string | number>>;

export const TRANSLATIONS: Readonly<Record<AppLocale, TranslationDictionary>> = {
  en,
  ru,
};

export function t(
  locale: AppLocale,
  key: TranslationKey,
  params?: TranslationParams,
): string {
  const dictionary = TRANSLATIONS[locale];
  const template = dictionary[key];
  if (params === undefined) {
    return template;
  }

  return template.replace(/\{\{(\w+)\}\}/g, (match, token: string) => {
    const value = params[token];
    return value === undefined ? match : String(value);
  });
}

export function getIntlLocaleTag(locale: AppLocale): string {
  return locale === 'ru' ? 'ru-RU' : 'en-US';
}

const BUILT_IN_TIMER_LABEL_KEYS: Readonly<Record<string, TranslationKey>> = {
  'Quick Break': 'timer.preset.quickBreak',
  'Focus Sprint': 'timer.preset.focusSprint',
  'Deep Work': 'timer.preset.deepWork',
  Timer: 'timer.defaultName',
};

export function localizeBuiltInTimerLabel(
  locale: AppLocale,
  label: string | null,
): string | null {
  if (label === null) {
    return null;
  }
  const key = BUILT_IN_TIMER_LABEL_KEYS[label];
  return key !== undefined ? t(locale, key) : label;
}
