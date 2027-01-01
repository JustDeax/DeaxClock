import { describe, expect, it } from 'vitest';
import {
  DEFAULT_APP_SETTINGS,
  PALETTE_IDS,
  SCHEMA_VERSION,
  SUPPORTED_LOCALES,
  THEME_MODES,
  clampInteger,
  err,
  isAppLocale,
  isDockPosition,
  isErr,
  isOk,
  isPaletteId,
  isPanelId,
  isSnowfallSeason,
  isTabId,
  isThemeMode,
  mapResult,
  ok,
  padTwoDigits,
  resolveSystemLocale,
  resolveTheme,
  splitDurationMs,
  validateAppSettings,
  validateBackupPayload,
} from '../index';

describe('domain/shared', () => {
  it('handles Result helpers accurately', () => {
    const success = ok(21);
    const mapped = mapResult(success, (value) => value * 2);
    expect(isOk(mapped)).toBe(true);
    if (isOk(mapped)) {
      expect(mapped.value).toBe(42);
    }

    const failure = err({ code: 'BAD', message: 'Invalid input' });
    const mappedErr = mapResult(failure, (value: number) => value * 2);
    expect(isErr(mappedErr)).toBe(true);
    if (isErr(mappedErr)) {
      expect(mappedErr.error.code).toBe('BAD');
    }
  });

  it('splits durations and clamps/pads integers cleanly', () => {
    expect(splitDurationMs(3_723_045)).toEqual({
      hours: 1,
      minutes: 2,
      seconds: 3,
      milliseconds: 45,
    });
    expect(splitDurationMs(-500)).toEqual({
      hours: 0,
      minutes: 0,
      seconds: 0,
      milliseconds: 0,
    });
    expect(clampInteger(120, 0, 59)).toBe(59);
    expect(clampInteger(-4, 0, 59)).toBe(0);
    expect(clampInteger(Number.NaN, 5, 10)).toBe(5);
    expect(padTwoDigits(7)).toBe('07');
    expect(padTwoDigits(42)).toBe('42');
  });

  it('validates tab, panel, and dock identifiers', () => {
    expect(isTabId('world-clock')).toBe(true);
    expect(isTabId('pomodoro')).toBe(true);
    expect(isTabId('unknown')).toBe(false);

    expect(isPanelId('settings')).toBe(true);
    expect(isPanelId('statistics')).toBe(true);
    expect(isPanelId('backup')).toBe(false);
    expect(isPanelId('modal')).toBe(false);

    expect(isDockPosition('left')).toBe(true);
    expect(isDockPosition('center')).toBe(false);
  });
});

describe('domain/settings', () => {
  it('resolves theme mode based on OS preference including AMOLED', () => {
    expect(THEME_MODES).toEqual(['system', 'light', 'dark', 'amoled']);
    expect(isThemeMode('amoled')).toBe(true);
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
    expect(resolveTheme('amoled', true)).toBe('amoled');
    expect(resolveTheme('amoled', false)).toBe('amoled');
  });

  it('validates settings with safe fallbacks, AMOLED mode, snowfallEnabled, showWorldClockSeconds, and rejects incompatible schemas', () => {
    expect(DEFAULT_APP_SETTINGS.showWorldClockSeconds).toBe(true);

    const valid = validateAppSettings({
      schemaVersion: SCHEMA_VERSION,
      themeMode: 'amoled',
      paletteId: 'teal',
      navPosition: 'left',
      startPage: 'timer',
      animationsEnabled: false,
      snowfallEnabled: true,
      showWorldClockSeconds: false,
    });

    expect(valid.ok).toBe(true);
    if (valid.ok) {
      expect(valid.value.themeMode).toBe('amoled');
      expect(valid.value.paletteId).toBe('teal');
      expect(valid.value.navPosition).toBe('left');
      expect(valid.value.startPage).toBe('timer');
      expect(valid.value.animationsEnabled).toBe(false);
      expect(valid.value.snowfallEnabled).toBe(true);
      expect(valid.value.showWorldClockSeconds).toBe(false);
      expect(valid.value.alarmSoundId).toBe(DEFAULT_APP_SETTINGS.alarmSoundId);
    }

    // Legacy payload without snowfallEnabled / showWorldClockSeconds falls back safely
    const legacy = validateAppSettings({
      schemaVersion: SCHEMA_VERSION,
      themeMode: 'dark',
    });
    expect(legacy.ok).toBe(true);
    if (legacy.ok) {
      expect(legacy.value.snowfallEnabled).toBe(false);
      expect(legacy.value.showWorldClockSeconds).toBe(true);
    }

    const wrongVersion = validateAppSettings({ schemaVersion: 99 });
    expect(wrongVersion.ok).toBe(false);

    const invalidRoot = validateAppSettings('not-an-object');
    expect(invalidRoot.ok).toBe(false);
  });

  it('supports all 12 M3 palette IDs and falls back safely on unknown palette IDs', () => {
    expect(PALETTE_IDS).toHaveLength(12);
    const expectedNewPalettes = [
      'ocean',
      'emerald',
      'coral',
      'crimson',
      'lavender',
      'slate',
    ] as const;

    for (const paletteId of PALETTE_IDS) {
      expect(isPaletteId(paletteId)).toBe(true);
      const res = validateAppSettings({
        schemaVersion: SCHEMA_VERSION,
        paletteId,
      });
      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.value.paletteId).toBe(paletteId);
      }
    }

    for (const nextPalette of expectedNewPalettes) {
      expect(PALETTE_IDS).toContain(nextPalette);
    }

    expect(isPaletteId('neon-unknown')).toBe(false);
    const fallback = validateAppSettings({
      schemaVersion: SCHEMA_VERSION,
      paletteId: 'neon-unknown',
    });
    expect(fallback.ok).toBe(true);
    if (fallback.ok) {
      expect(fallback.value.paletteId).toBe(DEFAULT_APP_SETTINGS.paletteId);
    }
  });

  it('validates supported locales, resolves system language, and migrates legacy settings safely', () => {
    expect(SUPPORTED_LOCALES).toEqual(['en', 'ru']);
    expect(isAppLocale('en')).toBe(true);
    expect(isAppLocale('ru')).toBe(true);
    expect(isAppLocale('de')).toBe(false);

    expect(resolveSystemLocale('ru')).toBe('ru');
    expect(resolveSystemLocale('ru-RU')).toBe('ru');
    expect(resolveSystemLocale('RU_KZ')).toBe('ru');
    expect(resolveSystemLocale('en-US')).toBe('en');
    expect(resolveSystemLocale('fr-FR')).toBe('en');
    expect(resolveSystemLocale(undefined)).toBe('en');
    expect(resolveSystemLocale(null)).toBe('en');

    // Explicit locale is preserved
    const explicitRu = validateAppSettings({
      schemaVersion: SCHEMA_VERSION,
      locale: 'ru',
    });
    expect(explicitRu.ok).toBe(true);
    if (explicitRu.ok) {
      expect(explicitRu.value.locale).toBe('ru');
    }

    // Legacy payload missing locale falls back safely to default or provided system fallback
    const legacyDefault = validateAppSettings({
      schemaVersion: SCHEMA_VERSION,
      themeMode: 'dark',
    });
    expect(legacyDefault.ok).toBe(true);
    if (legacyDefault.ok) {
      expect(legacyDefault.value.locale).toBe('en');
    }

    const legacyWithSystemFallback = validateAppSettings(
      { schemaVersion: SCHEMA_VERSION, themeMode: 'dark' },
      'ru',
    );
    expect(legacyWithSystemFallback.ok).toBe(true);
    if (legacyWithSystemFallback.ok) {
      expect(legacyWithSystemFallback.value.locale).toBe('ru');
    }

    // Invalid locale falls back cleanly
    const invalidLocale = validateAppSettings({
      schemaVersion: SCHEMA_VERSION,
      locale: 'es',
    });
    expect(invalidLocale.ok).toBe(true);
    if (invalidLocale.ok) {
      expect(invalidLocale.value.locale).toBe('en');
    }
  });

  it('detects snowfall season (15 Dec - 15 Jan inclusive) deterministically across time zones and respects explicit settings', () => {
    expect(isSnowfallSeason(Date.UTC(2026, 11, 14, 23, 59, 0), 'UTC')).toBe(
      false,
    );
    expect(isSnowfallSeason(Date.UTC(2026, 11, 15, 0, 0, 0), 'UTC')).toBe(true);
    expect(isSnowfallSeason(Date.UTC(2026, 11, 31, 23, 59, 0), 'UTC')).toBe(
      true,
    );
    expect(isSnowfallSeason(Date.UTC(2027, 0, 1, 0, 0, 0), 'UTC')).toBe(true);
    expect(isSnowfallSeason(Date.UTC(2027, 0, 15, 23, 59, 0), 'UTC')).toBe(
      true,
    );
    expect(isSnowfallSeason(Date.UTC(2027, 0, 16, 0, 0, 0), 'UTC')).toBe(false);
    expect(isSnowfallSeason(Date.UTC(2026, 6, 15, 12, 0, 0), 'UTC')).toBe(
      false,
    );
    expect(isSnowfallSeason(Number.NaN, 'UTC')).toBe(false);

    // Time zone boundary checks (UTC vs Asia/Tashkent UTC+5)
    const dec14LateUtc = Date.UTC(2026, 11, 14, 20, 0, 0);
    expect(isSnowfallSeason(dec14LateUtc, 'UTC')).toBe(false);
    expect(isSnowfallSeason(dec14LateUtc, 'Asia/Tashkent')).toBe(true);

    const jan15LateUtc = Date.UTC(2027, 0, 15, 20, 0, 0);
    expect(isSnowfallSeason(jan15LateUtc, 'UTC')).toBe(true);
    expect(isSnowfallSeason(jan15LateUtc, 'Asia/Tashkent')).toBe(false);

    // validateAppSettings uses defaultSnowfallEnabled when field is omitted, but preserves explicit false
    const missingSnowfall = validateAppSettings(
      { schemaVersion: SCHEMA_VERSION, themeMode: 'dark' },
      'en',
      true,
    );
    expect(missingSnowfall.ok).toBe(true);
    if (missingSnowfall.ok) {
      expect(missingSnowfall.value.snowfallEnabled).toBe(true);
    }

    const explicitFalse = validateAppSettings(
      {
        schemaVersion: SCHEMA_VERSION,
        themeMode: 'dark',
        snowfallEnabled: false,
      },
      'en',
      true,
    );
    expect(explicitFalse.ok).toBe(true);
    if (explicitFalse.ok) {
      expect(explicitFalse.value.snowfallEnabled).toBe(false);
    }
  });
});

describe('domain/backup', () => {
  it('validates backup payload schema and collections including locale, AMOLED, and snowfall', () => {
    const validPayload = validateBackupPayload({
      schemaVersion: SCHEMA_VERSION,
      exportedAt: 1_700_000_000_000,
      settings: {
        ...DEFAULT_APP_SETTINGS,
        locale: 'ru',
        themeMode: 'amoled',
        snowfallEnabled: true,
      },
      worldClocks: [],
      savedTimers: [],
      alarms: [],
      sessions: [],
    });

    expect(validPayload.ok).toBe(true);
    if (validPayload.ok) {
      expect(validPayload.value.settings.locale).toBe('ru');
      expect(validPayload.value.settings.themeMode).toBe('amoled');
      expect(validPayload.value.settings.snowfallEnabled).toBe(true);
    }

    const invalidPayload = validateBackupPayload({
      schemaVersion: SCHEMA_VERSION,
      exportedAt: 1_700_000_000_000,
      settings: DEFAULT_APP_SETTINGS,
      worldClocks: 'invalid',
      savedTimers: [],
      alarms: [],
      sessions: [],
    });

    expect(invalidPayload.ok).toBe(false);
  });
});
