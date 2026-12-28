import { describe, expect, it } from 'vitest';
import {
  DEFAULT_APP_SETTINGS,
  PALETTE_IDS,
  SCHEMA_VERSION,
  clampInteger,
  err,
  isDockPosition,
  isErr,
  isOk,
  isPaletteId,
  isPanelId,
  isTabId,
  mapResult,
  ok,
  padTwoDigits,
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
    expect(isPanelId('backup')).toBe(true);
    expect(isPanelId('modal')).toBe(false);

    expect(isDockPosition('left')).toBe(true);
    expect(isDockPosition('center')).toBe(false);
  });
});

describe('domain/settings', () => {
  it('resolves theme mode based on OS preference', () => {
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
  });

  it('validates settings with safe fallbacks and rejects incompatible schemas', () => {
    const valid = validateAppSettings({
      schemaVersion: SCHEMA_VERSION,
      themeMode: 'dark',
      paletteId: 'teal',
      navPosition: 'left',
      startPage: 'timer',
      animationsEnabled: false,
    });

    expect(valid.ok).toBe(true);
    if (valid.ok) {
      expect(valid.value.themeMode).toBe('dark');
      expect(valid.value.paletteId).toBe('teal');
      expect(valid.value.navPosition).toBe('left');
      expect(valid.value.startPage).toBe('timer');
      expect(valid.value.animationsEnabled).toBe(false);
      expect(valid.value.alarmSoundId).toBe(DEFAULT_APP_SETTINGS.alarmSoundId);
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
});

describe('domain/backup', () => {
  it('validates backup payload schema and collections', () => {
    const validPayload = validateBackupPayload({
      schemaVersion: SCHEMA_VERSION,
      exportedAt: 1_700_000_000_000,
      settings: DEFAULT_APP_SETTINGS,
      worldClocks: [],
      savedTimers: [],
      alarms: [],
      sessions: [],
    });

    expect(validPayload.ok).toBe(true);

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
