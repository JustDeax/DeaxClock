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
